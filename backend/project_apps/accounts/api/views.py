from decimal import Decimal

from django.contrib.auth import authenticate, get_user_model
from django.contrib.auth.models import update_last_login
from django.conf import settings
from django.db.models import Count, Q, Sum, Max, DecimalField
from django.db.models.functions import Coalesce

from rest_framework import status
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView


from rest_framework_simplejwt.tokens import RefreshToken, TokenError

from project_apps.accounts.api.serializers import UserRegistrationSerializer


def _empty_user_activity() -> dict:
    return {
        "total_orders": 0,
        "completed_orders": 0,
        "cancelled_orders": 0,
        "pending_orders": 0,
        "confirmed_orders": 0,
        "paid_orders": 0,
        "total_spent": "0.00",
        "pending_amount": "0.00",
        "currency": "ETB",
        "last_order_at": None,
        "reviews_count": 0,
        "active_cart_items": 0,
    }


def _build_user_activity_map(user_ids: list[int]) -> dict[int, dict]:
    """
    Aggregate order, spend, review, and active cart metrics per user ID.
    Runs separate per-model queries to prevent multi-join Cartesian inflation.
    """
    activity_map = {uid: _empty_user_activity() for uid in user_ids}
    if not user_ids:
        return activity_map

    from project_apps.orders.models import Order
    from project_apps.products.models import ProductReview
    from project_apps.cart.models import CartItem

    order_rows = (
        Order.objects.filter(user_id__in=user_ids)
        .values("user_id")
        .annotate(
            total_orders=Count("id"),
            completed_orders=Count("id", filter=Q(status=Order.Status.COMPLETED)),
            cancelled_orders=Count("id", filter=Q(status=Order.Status.CANCELLED)),
            pending_orders=Count("id", filter=Q(status=Order.Status.PENDING)),
            confirmed_orders=Count(
                "id",
                filter=Q(status__in=[Order.Status.CONFIRMED, Order.Status.PROCESSING]),
            ),
            paid_orders=Count(
                "id",
                filter=Q(payment_status=Order.PaymentStatus.PAID)
                & ~Q(status=Order.Status.CANCELLED),
            ),
            total_spent=Coalesce(
                Sum(
                    "total",
                    filter=Q(payment_status=Order.PaymentStatus.PAID)
                    & ~Q(status=Order.Status.CANCELLED),
                ),
                Decimal("0.00"),
                output_field=DecimalField(max_digits=14, decimal_places=2),
            ),
            pending_amount=Coalesce(
                Sum(
                    "total",
                    filter=Q(
                        payment_status__in=[
                            Order.PaymentStatus.UNPAID,
                            Order.PaymentStatus.PENDING,
                        ]
                    )
                    & ~Q(status=Order.Status.CANCELLED),
                ),
                Decimal("0.00"),
                output_field=DecimalField(max_digits=14, decimal_places=2),
            ),
            last_order_at=Max("created_at"),
        )
    )
    for row in order_rows:
        entry = activity_map.get(row["user_id"])
        if entry is not None:
            entry["total_orders"] = row["total_orders"]
            entry["completed_orders"] = row["completed_orders"]
            entry["cancelled_orders"] = row["cancelled_orders"]
            entry["pending_orders"] = row["pending_orders"]
            entry["confirmed_orders"] = row["confirmed_orders"]
            entry["paid_orders"] = row["paid_orders"]
            entry["total_spent"] = f"{Decimal(row['total_spent'] or 0):.2f}"
            entry["pending_amount"] = f"{Decimal(row['pending_amount'] or 0):.2f}"
            entry["last_order_at"] = row["last_order_at"]

    review_rows = (
        ProductReview.objects.filter(user_id__in=user_ids)
        .values("user_id")
        .annotate(reviews_count=Count("id"))
    )
    for row in review_rows:
        entry = activity_map.get(row["user_id"])
        if entry is not None:
            entry["reviews_count"] = row["reviews_count"]

    cart_rows = (
        CartItem.objects.filter(cart__user_id__in=user_ids, cart__status="active")
        .values("cart__user_id")
        .annotate(active_cart_items=Coalesce(Sum("quantity"), 0))
    )
    for row in cart_rows:
        entry = activity_map.get(row["cart__user_id"])
        if entry is not None:
            entry["active_cart_items"] = int(row["active_cart_items"] or 0)

    return activity_map


class UserRegistrationView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        serializer = UserRegistrationSerializer(data=request.data)
        if serializer.is_valid():
            user = serializer.save()
            update_last_login(None, user)

            refresh = RefreshToken.for_user(user)
            access_token = refresh.access_token
            secure = not settings.DEBUG

            user_data = {
                "id": user.id,
                "email": user.email,
                "full_name": user.full_name,
                "is_staff": user.is_staff,
                "is_superuser": user.is_superuser,
            }

            response = Response(
                {
                    "message": "Registration successful",
                    "user": user_data,
                    "email": user.email,
                    "full_name": user.full_name,
                },
                status=status.HTTP_201_CREATED,
            )
            response.set_cookie(
                key="access_token",
                value=str(access_token),
                httponly=True,
                secure=secure,
                samesite="Lax",
                max_age=60 * 15,
                path="/",
            )
            response.set_cookie(
                key="refresh_token",
                value=str(refresh),
                httponly=True,
                secure=secure,
                samesite="Lax",
                max_age=60 * 60 * 24 * 7,
                path="/",
            )
            return response
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


class LoginView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        email = request.data.get("email")
        password = request.data.get("password")

        if not email or not password:
            return Response(
                {"detail": "Email and password are required."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        user = authenticate(request, username=email, password=password)

        if user is None:
            return Response(
                {"detail": "Invalid credentials."}, status=status.HTTP_401_UNAUTHORIZED
            )
        if not user.is_active:
            return Response(
                {"detail": "Account is inactive."}, status=status.HTTP_403_FORBIDDEN
            )

        update_last_login(None, user)

        refresh = RefreshToken.for_user(user)
        access_token = refresh.access_token
        secure = not settings.DEBUG

        response = Response(
            {
                "message": "Login successful",
                "user": {
                    "email": user.email,
                    "full_name": user.full_name,
                    "is_staff": user.is_staff,
                    "is_superuser": user.is_superuser,
                },
            },
            status=status.HTTP_200_OK,
        )
        response.set_cookie(
            key="access_token",
            value=str(access_token),
            httponly=True,
            secure=secure,
            samesite="Lax",
            max_age=60 * 15,
            path="/",
        )
        response.set_cookie(
            key="refresh_token",
            value=str(refresh),
            httponly=True,
            secure=secure,
            samesite="Lax",
            max_age=60 * 60 * 24 * 7,
            path="/",
        )
        return response


class CurrentUserView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        user = request.user
        return Response({
            "email": user.email,
            "full_name": user.full_name,
            "is_staff": user.is_staff,
            "is_superuser": user.is_superuser,
        })


class AdminUserListView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        if not request.user.is_staff:
            return Response({"detail": "Admin permission required."}, status=status.HTTP_403_FORBIDDEN)

        User = get_user_model()
        users_qs = User.objects.all()

        search = (request.query_params.get("search") or "").strip()
        if search:
            users_qs = users_qs.filter(
                Q(email__icontains=search) | Q(full_name__icontains=search)
            )

        role = (request.query_params.get("role") or "").strip().lower()
        if role == "staff":
            users_qs = users_qs.filter(Q(is_staff=True) | Q(is_superuser=True))
        elif role == "customer":
            users_qs = users_qs.filter(is_staff=False, is_superuser=False)

        account_status = (request.query_params.get("status") or "").strip().lower()
        if account_status == "active":
            users_qs = users_qs.filter(is_active=True)
        elif account_status == "inactive":
            users_qs = users_qs.filter(is_active=False)

        users = list(users_qs.order_by("-id"))
        activity_map = _build_user_activity_map([u.id for u in users])

        data = [
            {
                "id": u.id,
                "email": u.email,
                "full_name": u.full_name,
                "is_active": u.is_active,
                "is_staff": u.is_staff,
                "is_superuser": u.is_superuser,
                "last_login": u.last_login,
                "activity": activity_map[u.id],
            }
            for u in users
        ]

        activity_filter = (request.query_params.get("activity") or "").strip().lower()
        if activity_filter == "with_orders":
            data = [row for row in data if row["activity"]["total_orders"] > 0]
        elif activity_filter == "active_customers":
            data = [
                row
                for row in data
                if row["activity"]["total_orders"] > 0
                or row["activity"]["reviews_count"] > 0
                or row["activity"]["active_cart_items"] > 0
            ]
        elif activity_filter == "no_activity":
            data = [
                row
                for row in data
                if row["activity"]["total_orders"] == 0
                and row["activity"]["reviews_count"] == 0
                and row["activity"]["active_cart_items"] == 0
            ]

        ordering = (request.query_params.get("ordering") or "activity").strip().lower()
        if ordering == "full_name":
            data.sort(
                key=lambda row: (
                    (row["full_name"] or row["email"]).lower(),
                    row["id"],
                )
            )
        elif ordering in {"-id", "newest"}:
            data.sort(key=lambda row: row["id"], reverse=True)
        elif ordering == "-last_login":
            data.sort(
                key=lambda row: (
                    row["last_login"] is not None,
                    row["last_login"].timestamp() if row["last_login"] else 0.0,
                    row["id"],
                ),
                reverse=True,
            )
        elif ordering == "-total_orders":
            data.sort(
                key=lambda row: (
                    row["activity"]["total_orders"],
                    Decimal(row["activity"]["total_spent"]),
                    row["id"],
                ),
                reverse=True,
            )
        elif ordering == "-total_spent":
            data.sort(
                key=lambda row: (
                    Decimal(row["activity"]["total_spent"]),
                    row["activity"]["total_orders"],
                    row["id"],
                ),
                reverse=True,
            )
        else:
            data.sort(
                key=lambda row: (
                    Decimal(row["activity"]["total_spent"]),
                    row["activity"]["total_orders"],
                    row["activity"]["reviews_count"],
                    row["activity"]["active_cart_items"],
                    row["last_login"].timestamp() if row["last_login"] else 0.0,
                    row["id"],
                ),
                reverse=True,
            )

        return Response(data, status=status.HTTP_200_OK)

    def post(self, request):
        """
        Endpoint to add a new staff member.
        Only staff administrators can create new staff accounts.
        """
        if not request.user.is_staff:
            return Response({"detail": "Admin permission required."}, status=status.HTTP_403_FORBIDDEN)

        email = (request.data.get("email") or "").strip().lower()
        full_name = (request.data.get("full_name") or "").strip()
        password = request.data.get("password")
        is_staff = request.data.get("is_staff", True)
        is_superuser = request.data.get("is_superuser", False)

        errors = {}
        if not email:
            errors["email"] = "Email address is required."
        elif "@" not in email or "." not in email:
            errors["email"] = "Please enter a valid email address."

        if not full_name:
            errors["full_name"] = "Full name is required."

        if not password:
            errors["password"] = "Password is required."
        elif len(password) < 8:
            errors["password"] = "Password must be at least 8 characters long."

        User = get_user_model()
        if email and User.objects.filter(email__iexact=email).exists():
            errors["email"] = "A user with this email address already exists."

        # Only superusers can grant superuser status
        if is_superuser and not request.user.is_superuser:
            errors["is_superuser"] = "Only superusers can grant superuser privileges."

        if errors:
            return Response(errors, status=status.HTTP_400_BAD_REQUEST)

        user = User.objects.create_user(
            email=email,
            full_name=full_name,
            password=password,
            is_staff=bool(is_staff),
            is_superuser=bool(is_superuser and request.user.is_superuser),
            is_active=True,
        )

        return Response(
            {
                "message": "Staff member created successfully.",
                "user": {
                    "id": user.id,
                    "email": user.email,
                    "full_name": user.full_name,
                    "is_active": user.is_active,
                    "is_staff": user.is_staff,
                    "is_superuser": user.is_superuser,
                    "last_login": user.last_login,
                    "activity": _empty_user_activity(),
                },
            },
            status=status.HTTP_201_CREATED,
        )


class AdminUserDetailView(APIView):
    permission_classes = [IsAuthenticated]

    def patch(self, request, pk):
        if not request.user.is_staff:
            return Response({"detail": "Admin permission required."}, status=status.HTTP_403_FORBIDDEN)

        User = get_user_model()
        try:
            target_user = User.objects.get(pk=pk)
        except User.DoesNotExist:
            return Response({"detail": "User not found."}, status=status.HTTP_404_NOT_FOUND)

        # Safety check: Prevent revoking one's own staff status
        if target_user.id == request.user.id and "is_staff" in request.data and not request.data["is_staff"]:
            return Response(
                {"detail": "You cannot revoke your own staff privileges."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if "is_active" in request.data:
            target_user.is_active = bool(request.data["is_active"])

        if "is_staff" in request.data:
            target_user.is_staff = bool(request.data["is_staff"])

        if "is_superuser" in request.data:
            if not request.user.is_superuser:
                return Response(
                    {"detail": "Only superusers can modify superuser status."},
                    status=status.HTTP_403_FORBIDDEN,
                )
            target_user.is_superuser = bool(request.data["is_superuser"])

        if "full_name" in request.data:
            full_name = str(request.data["full_name"]).strip()
            if full_name:
                target_user.full_name = full_name

        target_user.save()
        activity_map = _build_user_activity_map([target_user.id])

        return Response(
            {
                "id": target_user.id,
                "email": target_user.email,
                "full_name": target_user.full_name,
                "is_active": target_user.is_active,
                "is_staff": target_user.is_staff,
                "is_superuser": target_user.is_superuser,
                "last_login": target_user.last_login,
                "activity": activity_map[target_user.id],
            },
            status=status.HTTP_200_OK,
        )


class AdminUserActivityDetailView(APIView):
    """
    Returns full detailed activity overview for a specific customer or user,
    including order breakdown, cancellation statistics, and recent order history.
    """
    permission_classes = [IsAuthenticated]

    def get(self, request, pk):
        if not request.user.is_staff:
            return Response({"detail": "Admin permission required."}, status=status.HTTP_403_FORBIDDEN)

        User = get_user_model()
        target_user = User.objects.filter(pk=pk).first()

        if not target_user:
            return Response({"detail": "User not found."}, status=status.HTTP_404_NOT_FOUND)

        act = _build_user_activity_map([target_user.id])[target_user.id]
        total_orders = act["total_orders"]
        cancelled_orders = act["cancelled_orders"]
        paid_orders = act["paid_orders"]
        cancellation_rate = (
            round((cancelled_orders / total_orders) * 100, 1) if total_orders > 0 else 0.0
        )
        total_spent = float(act["total_spent"])
        avg_order_value = (
            round(total_spent / paid_orders, 2) if paid_orders > 0 else 0.0
        )

        from project_apps.orders.models import Order
        recent_orders = (
            Order.objects.filter(user=target_user)
            .prefetch_related("items")
            .order_by("-created_at")[:20]
        )

        orders_data = [
            {
                "id": str(o.id),
                "order_number": o.order_number,
                "created_at": o.created_at,
                "status": o.status,
                "payment_status": o.payment_status,
                "fulfillment_status": o.fulfillment_status,
                "total": str(o.total),
                "currency": o.currency,
                "item_count": o.items.count(),
            }
            for o in recent_orders
        ]

        return Response(
            {
                "user": {
                    "id": target_user.id,
                    "email": target_user.email,
                    "full_name": target_user.full_name,
                    "is_active": target_user.is_active,
                    "is_staff": target_user.is_staff,
                    "is_superuser": target_user.is_superuser,
                    "last_login": target_user.last_login,
                },
                "stats": {
                    **act,
                    "cancellation_rate": cancellation_rate,
                    "avg_order_value": avg_order_value,
                },
                "recent_orders": orders_data,
            },
            status=status.HTTP_200_OK,
        )


class RefreshTokenView(APIView):
    """
    Refresh the access token using the refresh_token stored in the HttpOnly cookie.
    """
    permission_classes = [AllowAny]

    def post(self, request):
        refresh_token_str = request.COOKIES.get("refresh_token")
        if not refresh_token_str:
            return Response(
                {"detail": "No refresh token found."},
                status=status.HTTP_401_UNAUTHORIZED,
            )

        try:
            token = RefreshToken(refresh_token_str)

            # B7 FIX: derive the new refresh token from the validated token itself,
            # not from request.user (which is AnonymousUser at this point because
            # the old access token is expired and cookie auth returns None).
            if settings.SIMPLE_JWT.get("ROTATE_REFRESH_TOKENS", True):
                try:
                    token.blacklist()
                except AttributeError:
                    pass
                # Build a new refresh token for the user encoded in the old token
                User = get_user_model()
                user = User.objects.get(pk=token['user_id'])
                new_refresh = RefreshToken.for_user(user)
            else:
                new_refresh = token

            access_token = new_refresh.access_token
            secure = not settings.DEBUG

            response = Response({"message": "Token refreshed"}, status=status.HTTP_200_OK)
            response.set_cookie(
                "access_token",
                str(access_token),
                httponly=True,
                secure=secure,
                samesite="Lax",
                max_age=60 * 15,
                path="/",
            )
            response.set_cookie(
                "refresh_token",
                str(new_refresh),
                httponly=True,
                secure=secure,
                samesite="Lax",
                max_age=60 * 60 * 24 * 7,
                path="/",
            )
            return response

        except TokenError:
            return Response(
                {"detail": "Invalid or expired refresh token."},
                status=status.HTTP_401_UNAUTHORIZED,
            )


class LogoutView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        # AllowAny ensures logout succeeds and deletes cookies even if
        # the current access token is expired.
        refresh_token_str = request.COOKIES.get("refresh_token")

        response = Response({"message": "Logged out successfully"}, status=status.HTTP_200_OK)
        response.delete_cookie("access_token", path="/", samesite="Lax")
        response.delete_cookie("refresh_token", path="/", samesite="Lax")

        if refresh_token_str:
            try:
                token = RefreshToken(refresh_token_str)
                token.blacklist()
            except (TokenError, AttributeError):
                pass

        return response
