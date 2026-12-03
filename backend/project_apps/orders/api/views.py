"""
Customer-facing order views.

POST /api/checkout/              create order from cart
GET  /api/orders/                list current user's orders
GET  /api/orders/<uuid>/         retrieve one order
POST /api/orders/<uuid>/cancel/  cancel an eligible order
"""

from django.db.models import Count, Q
from django.http import HttpResponse
from rest_framework import status
from rest_framework.pagination import PageNumberPagination
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from project_apps.orders.api.serializers import (
    CancelOrderSerializer,
    CheckoutRequestSerializer,
    OrderDetailSerializer,
    OrderListSerializer,
    OrderReturnRequestSerializer,
    ReturnRequestCreateSerializer,
)
from project_apps.orders.exceptions import (
    CartNotEligible,
    CheckoutInProgress,
    EmptyCart,
    IdempotencyConflict,
    InsufficientStock,
    InvalidAddress,
    InvalidQuantity,
    InvalidTransition,
    OrderAlreadyCancelled,
    OrderError,
    OrderNotCancellable,
    OrderNotFound,
    OrderPricingError,
    ProductUnavailable,
)
from project_apps.orders.invoice import generate_order_invoice_pdf
from project_apps.orders.models import Order, OrderReturnRequest
from project_apps.orders.services import (
    archive_order,
    cancel_order,
    checkout_cart,
    reorder_items,
    request_order_return,
    restore_order,
    transition_fulfillment_status,
    transition_order_status,
    update_order_tracking,
)


def _error(exc: Exception, http_status: int) -> Response:
    return Response({"detail": str(exc)}, status=http_status)


class CheckoutView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        payload = request.data
        if hasattr(payload, "copy"):
            payload = payload.copy()
        else:
            payload = dict(payload)
        if not payload.get("idempotency_key"):
            header_key = request.headers.get("Idempotency-Key")
            if header_key:
                payload["idempotency_key"] = header_key

        serializer = CheckoutRequestSerializer(data=payload)
        if not serializer.is_valid():
            return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

        data = serializer.validated_data
        try:
            order = checkout_cart(
                user=request.user,
                shipping_address=data["shipping_address"],
                idempotency_key=data["idempotency_key"],
                cart_id=data.get("cart_id"),
            )
        except (EmptyCart, InvalidAddress, InvalidQuantity, ProductUnavailable, OrderPricingError) as exc:
            return _error(exc, status.HTTP_400_BAD_REQUEST)
        except InsufficientStock as exc:
            return _error(exc, status.HTTP_409_CONFLICT)
        except CartNotEligible as exc:
            return _error(exc, status.HTTP_404_NOT_FOUND)
        except (IdempotencyConflict, CheckoutInProgress) as exc:
            return _error(exc, status.HTTP_409_CONFLICT)
        except OrderError as exc:
            return _error(exc, status.HTTP_400_BAD_REQUEST)

        return Response(
            OrderDetailSerializer(order).data,
            status=status.HTTP_201_CREATED,
        )


class OrderListView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        if request.user.is_staff and not request.query_params.get("me"):
            orders = Order.objects.all()
        else:
            orders = Order.objects.filter(user=request.user)

        # 1. Archive filter (default: active/unarchived only)
        archived_param = request.query_params.get("archived", "false").lower()
        if archived_param == "true":
            orders = orders.filter(is_archived=True)
        elif archived_param != "all":
            orders = orders.filter(is_archived=False)

        # 2. Search query (order number, product name, SKU)
        search_query = request.query_params.get("search") or request.query_params.get("q")
        if search_query:
            search_query = search_query.strip()
            orders = orders.filter(
                Q(order_number__icontains=search_query)
                | Q(items__product_name__icontains=search_query)
                | Q(items__sku__icontains=search_query)
            ).distinct()

        # 3. Status filter
        status_filter = request.query_params.get("status")
        if status_filter:
            status_filter = status_filter.lower().strip()
            if status_filter == "active":
                orders = orders.filter(
                    status__in=[Order.Status.PENDING, Order.Status.CONFIRMED, Order.Status.PROCESSING]
                )
            elif status_filter in ("in_transit", "shipped"):
                orders = orders.filter(fulfillment_status=Order.FulfillmentStatus.SHIPPED)
            elif status_filter in ("delivered", "completed"):
                orders = orders.filter(
                    Q(fulfillment_status=Order.FulfillmentStatus.DELIVERED) | Q(status=Order.Status.COMPLETED)
                )
            elif status_filter in ("returned", "refunded"):
                orders = orders.filter(
                    Q(payment_status=Order.PaymentStatus.REFUNDED) | Q(return_requests__isnull=False)
                ).distinct()
            elif status_filter == "cancelled":
                orders = orders.filter(status=Order.Status.CANCELLED)
            elif hasattr(Order.Status, status_filter.upper()):
                orders = orders.filter(status=status_filter)

        # 4. Date range filter
        start_date = request.query_params.get("start_date") or request.query_params.get("from")
        if start_date:
            orders = orders.filter(created_at__date__gte=start_date)

        end_date = request.query_params.get("end_date") or request.query_params.get("to")
        if end_date:
            orders = orders.filter(created_at__date__lte=end_date)

        # 5. Sorting
        sort_by = request.query_params.get("sort", "newest").lower()
        if sort_by == "oldest":
            orders = orders.order_by("created_at")
        elif sort_by == "total_desc":
            orders = orders.order_by("-total")
        elif sort_by == "total_asc":
            orders = orders.order_by("total")
        else:
            orders = orders.order_by("-created_at")

        orders = orders.annotate(item_count=Count("items", distinct=True)).prefetch_related("items")

        # 6. Pagination (Optional, enabled when page param is present)
        if request.query_params.get("page"):
            paginator = PageNumberPagination()
            page_size = int(request.query_params.get("page_size", 10))
            paginator.page_size = min(max(page_size, 1), 100)
            page = paginator.paginate_queryset(orders, request)
            serializer = OrderListSerializer(page, many=True)
            return paginator.get_paginated_response(serializer.data)

        serializer = OrderListSerializer(orders, many=True)
        return Response(serializer.data, status=status.HTTP_200_OK)


class OrderSummaryStatsView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        user = request.user
        base_qs = Order.objects.filter(user=user)
        active_qs = base_qs.filter(is_archived=False)

        total_orders = active_qs.count()
        pending_orders = active_qs.filter(status=Order.Status.PENDING).count()
        in_transit_orders = active_qs.filter(fulfillment_status=Order.FulfillmentStatus.SHIPPED).count()
        delivered_orders = active_qs.filter(
            Q(fulfillment_status=Order.FulfillmentStatus.DELIVERED) | Q(status=Order.Status.COMPLETED)
        ).count()
        cancelled_orders = active_qs.filter(status=Order.Status.CANCELLED).count()
        archived_orders = base_qs.filter(is_archived=True).count()

        return Response(
            {
                "total_orders": total_orders,
                "pending_orders": pending_orders,
                "in_transit_orders": in_transit_orders,
                "delivered_orders": delivered_orders,
                "cancelled_orders": cancelled_orders,
                "archived_orders": archived_orders,
            },
            status=status.HTTP_200_OK,
        )


class OrderDetailView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request, pk):
        try:
            qs = Order.objects.select_related("user").prefetch_related("items", "return_requests")
            if request.user.is_staff:
                order = qs.get(pk=pk)
            else:
                order = qs.get(pk=pk, user=request.user)
        except (Order.DoesNotExist, ValueError):
            return Response(
                {"detail": "Order not found."},
                status=status.HTTP_404_NOT_FOUND,
            )
        return Response(OrderDetailSerializer(order).data, status=status.HTTP_200_OK)


class OrderArchiveView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request, pk):
        try:
            order = archive_order(order_id=pk, user=request.user)
        except OrderNotFound as exc:
            return _error(exc, status.HTTP_404_NOT_FOUND)
        return Response(OrderDetailSerializer(order).data, status=status.HTTP_200_OK)


class OrderRestoreView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request, pk):
        try:
            order = restore_order(order_id=pk, user=request.user)
        except OrderNotFound as exc:
            return _error(exc, status.HTTP_404_NOT_FOUND)
        return Response(OrderDetailSerializer(order).data, status=status.HTTP_200_OK)


class OrderInvoiceDownloadView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request, pk):
        try:
            qs = Order.objects.select_related("user").prefetch_related("items")
            if request.user.is_staff:
                order = qs.get(pk=pk)
            else:
                order = qs.get(pk=pk, user=request.user)
        except (Order.DoesNotExist, ValueError):
            return Response(
                {"detail": "Order not found."},
                status=status.HTTP_404_NOT_FOUND,
            )

        pdf_bytes = generate_order_invoice_pdf(order)
        filename = f"invoice_{order.order_number}.pdf"
        response = HttpResponse(pdf_bytes, content_type="application/pdf")
        response["Content-Disposition"] = f'attachment; filename="{filename}"'
        return response


class OrderReorderView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request, pk):
        try:
            result = reorder_items(order_id=pk, user=request.user)
        except OrderNotFound as exc:
            return _error(exc, status.HTTP_404_NOT_FOUND)
        except OrderError as exc:
            return _error(exc, status.HTTP_400_BAD_REQUEST)

        return Response(result, status=status.HTTP_200_OK)


class OrderReturnRequestView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request, pk):
        serializer = ReturnRequestCreateSerializer(data=request.data or {})
        if not serializer.is_valid():
            return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

        data = serializer.validated_data
        try:
            return_req = request_order_return(
                order_id=pk,
                user=request.user,
                reason=data["reason"],
                details=data.get("details", ""),
            )
        except OrderNotFound as exc:
            return _error(exc, status.HTTP_404_NOT_FOUND)
        except OrderError as exc:
            return _error(exc, status.HTTP_400_BAD_REQUEST)

        return Response(
            OrderReturnRequestSerializer(return_req).data,
            status=status.HTTP_201_CREATED,
        )


class OrderStatusTransitionView(APIView):
    permission_classes = [IsAuthenticated]

    def patch(self, request, pk):
        if not request.user.is_staff:
            return Response({"detail": "Admin permission required."}, status=status.HTTP_403_FORBIDDEN)
        status_val = request.data.get("status")
        fulfillment_val = request.data.get("fulfillment_status")
        tracking_fields_present = any(
            k in request.data
            for k in ("tracking_number", "carrier_name", "tracking_url", "estimated_delivery_date")
        )
        try:
            order = None
            if status_val:
                order = transition_order_status(order_id=pk, user=request.user, new_status=status_val)
            if fulfillment_val:
                order = transition_fulfillment_status(order_id=pk, user=request.user, new_status=fulfillment_val)
            if tracking_fields_present:
                eta_val = request.data.get("estimated_delivery_date")
                if eta_val == "":
                    eta_val = None
                order = update_order_tracking(
                    order_id=pk,
                    user=request.user,
                    tracking_number=request.data.get("tracking_number"),
                    carrier_name=request.data.get("carrier_name"),
                    tracking_url=request.data.get("tracking_url"),
                    estimated_delivery_date=eta_val if "estimated_delivery_date" in request.data else None,
                )
            if not order:
                order = Order.objects.get(pk=pk)
            return Response(OrderDetailSerializer(order).data, status=status.HTTP_200_OK)
        except (OrderNotFound, InvalidTransition, OrderError) as exc:
            return _error(exc, status.HTTP_400_BAD_REQUEST)


class OrderCancelView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request, pk):
        serializer = CancelOrderSerializer(data=request.data or {})
        if not serializer.is_valid():
            return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

        try:
            order = cancel_order(
                order_id=pk,
                user=request.user,
                reason=serializer.validated_data.get("reason", ""),
            )
        except OrderNotFound as exc:
            return _error(exc, status.HTTP_404_NOT_FOUND)
        except OrderAlreadyCancelled as exc:
            return _error(exc, status.HTTP_409_CONFLICT)
        except (OrderNotCancellable, InvalidTransition) as exc:
            return _error(exc, status.HTTP_409_CONFLICT)
        except OrderError as exc:
            return _error(exc, status.HTTP_400_BAD_REQUEST)

        return Response(OrderDetailSerializer(order).data, status=status.HTTP_200_OK)
