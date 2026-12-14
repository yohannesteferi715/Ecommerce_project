"""
Deals API Views
===============
Public endpoints for browsing deals and admin endpoints for deal management.
"""

from __future__ import annotations

from decimal import Decimal
from django.db.models import Count, Q, Sum
from django.db.models.functions import Coalesce
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import generics, permissions, status
from rest_framework.pagination import PageNumberPagination
from rest_framework.response import Response
from rest_framework.views import APIView

from project_apps.deals.models import Deal, DealItem
from project_apps.deals.api.serializers import (
    DealPublicListSerializer,
    DealPublicDetailSerializer,
    DealItemPublicSerializer,
    AdminDealListSerializer,
    AdminDealDetailSerializer,
    AdminDealCreateUpdateSerializer,
    AdminDealItemSerializer,
    AdminDealItemCreateUpdateSerializer,
)


class DealPagination(PageNumberPagination):
    page_size = 12
    page_size_query_param = "page_size"
    max_page_size = 100
    page_query_param = "page"

    def paginate_queryset(self, queryset, request, view=None):
        if request.query_params.get("all") == "true":
            return None
        return super().paginate_queryset(queryset, request, view)

    def get_paginated_response(self, data):
        return Response({
            "count": self.page.paginator.count,
            "next": self.get_next_link(),
            "previous": self.get_previous_link(),
            "results": data,
        })


# -----------------------------------------------------------------------------
# Public Views
# -----------------------------------------------------------------------------

class DealListView(generics.ListAPIView):
    """
    Public customer-facing list of currently active or upcoming deals.
    Never exposes DRAFT or CANCELLED campaigns.
    """
    permission_classes = [permissions.AllowAny]
    pagination_class = DealPagination
    serializer_class = DealPublicListSerializer

    def get_queryset(self):
        now = timezone.now()
        include_upcoming = self.request.query_params.get("upcoming") == "true"
        is_featured = self.request.query_params.get("featured")
        search = (self.request.query_params.get("search") or "").strip()

        qs = Deal.objects.exclude(status__in=[Deal.DealStatus.DRAFT, Deal.DealStatus.CANCELLED])

        if include_upcoming:
            qs = qs.filter(end_date__gte=now)
        else:
            # Active only
            qs = qs.filter(start_date__lte=now, end_date__gte=now)

        if is_featured is not None:
            qs = qs.filter(is_featured=is_featured.lower() == "true")

        if search:
            qs = qs.filter(
                Q(name__icontains=search)
                | Q(description__icontains=search)
                | Q(items__variant__product__name__icontains=search)
                | Q(items__variant__product__category__name__icontains=search)
                | Q(items__variant__sku__icontains=search)
            ).distinct()

        return (
            qs.annotate(item_count=Count("items", distinct=True))
            .filter(item_count__gt=0)
            .prefetch_related(
                "items__variant__product__category",
                "items__variant__product__images",
                "items__variant__images",
                "items__variant__variant_attributes__attribute",
                "items__variant__variant_attributes__value",
            )
            .order_by("-is_featured", "-start_date")
        )


class FeaturedDealListView(generics.ListAPIView):
    """
    Returns active featured deals for homepage hero/flash banner.
    """
    permission_classes = [permissions.AllowAny]
    pagination_class = DealPagination
    serializer_class = DealPublicListSerializer

    def get_queryset(self):
        now = timezone.now()
        return (
            Deal.objects.exclude(status__in=[Deal.DealStatus.DRAFT, Deal.DealStatus.CANCELLED])
            .filter(is_featured=True, start_date__lte=now, end_date__gte=now)
            .annotate(item_count=Count("items", distinct=True))
            .filter(item_count__gt=0)
            .prefetch_related(
                "items__variant__product__images",
                "items__variant__images",
                "items__variant__variant_attributes__attribute",
                "items__variant__variant_attributes__value",
            )
            .order_by("-start_date")
        )


class DealDetailView(generics.RetrieveAPIView):
    """
    Customer-facing deal details with participating variants.
    """
    permission_classes = [permissions.AllowAny]
    serializer_class = DealPublicDetailSerializer

    def get_queryset(self):
        now = timezone.now()
        return (
            Deal.objects.exclude(status__in=[Deal.DealStatus.DRAFT, Deal.DealStatus.CANCELLED])
            .filter(end_date__gte=now)
            .annotate(item_count=Count("items", distinct=True))
            .prefetch_related(
                "items__variant__product",
                "items__variant__images",
                "items__variant__variant_attributes__attribute",
                "items__variant__variant_attributes__value",
            )
        )


class DealItemListView(generics.ListAPIView):
    """
    List eligible items inside a public deal.
    """
    permission_classes = [permissions.AllowAny]
    pagination_class = DealPagination
    serializer_class = DealItemPublicSerializer

    def get_queryset(self):
        deal_id = self.kwargs.get("pk")
        now = timezone.now()
        deal = get_object_or_404(
            Deal.objects.exclude(status__in=[Deal.DealStatus.DRAFT, Deal.DealStatus.CANCELLED]).filter(end_date__gte=now),
            pk=deal_id,
        )
        return (
            DealItem.objects.filter(deal=deal)
            .select_related("variant__product")
            .prefetch_related("variant__images", "variant__variant_attributes__attribute", "variant__variant_attributes__value")
            .order_by("created_at")
        )


# -----------------------------------------------------------------------------
# Admin Views
# -----------------------------------------------------------------------------

class AdminDealListCreateView(generics.ListCreateAPIView):
    """
    Admin listing and creation of promotional deal campaigns.
    """
    permission_classes = [permissions.IsAdminUser]
    pagination_class = DealPagination

    def get_serializer_class(self):
        if self.request.method == "POST":
            return AdminDealCreateUpdateSerializer
        return AdminDealListSerializer

    def get_queryset(self):
        qs = Deal.objects.all()

        status_param = self.request.query_params.get("status")
        if status_param:
            qs = qs.filter(status=status_param.upper())

        is_featured = self.request.query_params.get("is_featured")
        if is_featured is not None:
            qs = qs.filter(is_featured=is_featured.lower() == "true")

        search = self.request.query_params.get("search")
        if search:
            qs = qs.filter(Q(name__icontains=search) | Q(description__icontains=search))

        start_after = self.request.query_params.get("start_after")
        if start_after:
            qs = qs.filter(start_date__gte=start_after)

        end_before = self.request.query_params.get("end_before")
        if end_before:
            qs = qs.filter(end_date__lte=end_before)

        return (
            qs.annotate(
                item_count=Count("items", distinct=True),
                total_sold=Coalesce(Sum("items__quantity_sold"), 0),
            )
            .select_related("created_by")
            .order_by("-created_at")
        )

    def perform_create(self, serializer):
        serializer.save(created_by=self.request.user)


class AdminDealDetailView(generics.RetrieveUpdateDestroyAPIView):
    """
    Admin campaign details, edit, and safe deletion.
    """
    permission_classes = [permissions.IsAdminUser]

    def get_serializer_class(self):
        if self.request.method in ["PUT", "PATCH"]:
            return AdminDealCreateUpdateSerializer
        return AdminDealDetailSerializer

    def get_queryset(self):
        return (
            Deal.objects.all()
            .annotate(
                item_count=Count("items", distinct=True),
                total_sold=Coalesce(Sum("items__quantity_sold"), 0),
            )
            .select_related("created_by")
            .prefetch_related(
                "items__variant__product",
                "items__variant__images",
                "items__variant__variant_attributes__attribute",
                "items__variant__variant_attributes__value",
            )
        )

    def destroy(self, request, *args, **kwargs):
        deal = self.get_object()
        total_sold = deal.items.aggregate(sold=Coalesce(Sum("quantity_sold"), 0))["sold"]
        if total_sold > 0:
            return Response(
                {"detail": "Cannot delete deal with sales history. Please cancel the campaign instead."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        if deal.status in [Deal.DealStatus.ACTIVE, Deal.DealStatus.ENDED]:
            return Response(
                {"detail": "Cannot delete active or ended campaigns. Please cancel or archive instead."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        return super().destroy(request, *args, **kwargs)


class AdminDealCancelView(APIView):
    """
    Admin action to cancel a deal immediately.
    """
    permission_classes = [permissions.IsAdminUser]

    def post(self, request, pk: int):
        deal = get_object_or_404(Deal, pk=pk)
        if deal.status == Deal.DealStatus.CANCELLED:
            return Response(
                {"detail": "Deal is already cancelled."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        deal.status = Deal.DealStatus.CANCELLED
        deal.save(update_fields=["status", "updated_at"])
        serializer = AdminDealDetailSerializer(deal, context={"request": request})
        return Response(serializer.data, status=status.HTTP_200_OK)


class AdminDealItemCreateView(generics.CreateAPIView):
    """
    Admin endpoint to add a variant into a deal campaign.
    """
    permission_classes = [permissions.IsAdminUser]
    serializer_class = AdminDealItemCreateUpdateSerializer

    def get_deal(self) -> Deal:
        return get_object_or_404(Deal, pk=self.kwargs.get("pk"))

    def get_serializer_context(self):
        ctx = super().get_serializer_context()
        ctx["deal"] = self.get_deal()
        return ctx

    def perform_create(self, serializer):
        deal = self.get_deal()
        if deal.status == Deal.DealStatus.CANCELLED:
            raise serializers.ValidationError("Cannot add items to a cancelled deal.")
        serializer.save(deal=deal)


class AdminDealItemDetailView(generics.RetrieveUpdateDestroyAPIView):
    """
    Admin endpoint to view, update, or remove a variant from a deal campaign.
    """
    permission_classes = [permissions.IsAdminUser]

    def get_serializer_class(self):
        if self.request.method in ["PUT", "PATCH"]:
            return AdminDealItemCreateUpdateSerializer
        return AdminDealItemSerializer

    def get_queryset(self):
        deal_id = self.kwargs.get("pk")
        return (
            DealItem.objects.filter(deal_id=deal_id)
            .select_related("deal", "variant__product")
            .prefetch_related("variant__images", "variant__variant_attributes__attribute", "variant__variant_attributes__value")
        )

    def get_object(self):
        item_id = self.kwargs.get("item_id")
        return get_object_or_404(self.get_queryset(), pk=item_id)

    def get_serializer_context(self):
        ctx = super().get_serializer_context()
        ctx["deal"] = get_object_or_404(Deal, pk=self.kwargs.get("pk"))
        return ctx

    def destroy(self, request, *args, **kwargs):
        item = self.get_object()
        if item.quantity_sold > 0:
            return Response(
                {"detail": "Cannot remove item that has recorded sales history."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        return super().destroy(request, *args, **kwargs)
