"""
Order serializers — request validation and response shaping only.
Business logic lives in services.py.
"""

from __future__ import annotations

from rest_framework import serializers

from project_apps.orders.models import Order, OrderItem, OrderReturnRequest


class ShippingAddressSerializer(serializers.Serializer):
    full_name = serializers.CharField(max_length=255)
    line1 = serializers.CharField(max_length=255)
    line2 = serializers.CharField(max_length=255, required=False, allow_blank=True, default="")
    city = serializers.CharField(max_length=255)
    state = serializers.CharField(max_length=255, required=False, allow_blank=True, default="")
    postal_code = serializers.CharField(max_length=255)
    country = serializers.CharField(min_length=2, max_length=255)
    phone = serializers.CharField(max_length=255, required=False, allow_blank=True, default="")


class CheckoutRequestSerializer(serializers.Serializer):
    idempotency_key = serializers.CharField(min_length=8, max_length=128)
    cart_id = serializers.IntegerField(min_value=1, required=False)
    shipping_address = ShippingAddressSerializer()

    def to_internal_value(self, data):
        # Drop client-supplied financial fields rather than trusting them.
        if hasattr(data, "copy"):
            data = data.copy()
            for key in (
                "subtotal",
                "total",
                "unit_price",
                "line_total",
                "discount_amount",
                "tax_amount",
                "shipping_fee",
                "status",
                "payment_status",
                "user_id",
            ):
                data.pop(key, None)
        return super().to_internal_value(data)


class CancelOrderSerializer(serializers.Serializer):
    reason = serializers.CharField(max_length=500, required=False, allow_blank=True, default="")


class ReturnRequestCreateSerializer(serializers.Serializer):
    reason = serializers.ChoiceField(choices=OrderReturnRequest.Reason.choices)
    details = serializers.CharField(max_length=1000, required=False, allow_blank=True, default="")


class OrderReturnRequestSerializer(serializers.ModelSerializer):
    reason_display = serializers.CharField(source="get_reason_display", read_only=True)
    status_display = serializers.CharField(source="get_status_display", read_only=True)

    class Meta:
        model = OrderReturnRequest
        fields = [
            "id",
            "reason",
            "reason_display",
            "details",
            "status",
            "status_display",
            "refund_amount",
            "admin_notes",
            "created_at",
            "updated_at",
        ]
        read_only_fields = fields


class OrderItemSerializer(serializers.ModelSerializer):
    image_url = serializers.SerializerMethodField()

    class Meta:
        model = OrderItem
        fields = [
            "id",
            "variant",
            "product_name",
            "sku",
            "variant_attributes",
            "unit_price",
            "quantity",
            "line_total",
            "original_price",
            "applied_promotion",
            "deal",
            "promotion_metadata",
            "image_url",
        ]
        read_only_fields = fields

    def get_image_url(self, obj) -> str | None:
        try:
            if obj.variant and obj.variant.product and obj.variant.product.featured_image:
                return obj.variant.product.featured_image.url
        except Exception:
            return None
        return None


class OrderListSerializer(serializers.ModelSerializer):
    item_count = serializers.IntegerField(read_only=True)
    is_cancellable = serializers.BooleanField(read_only=True)
    is_return_eligible = serializers.BooleanField(read_only=True)
    items_summary = serializers.SerializerMethodField()

    class Meta:
        model = Order
        fields = [
            "id",
            "order_number",
            "status",
            "payment_status",
            "fulfillment_status",
            "subtotal",
            "shipping_fee",
            "discount_amount",
            "tax_amount",
            "total",
            "currency",
            "item_count",
            "items_summary",
            "is_archived",
            "archived_at",
            "invoice_number",
            "is_cancellable",
            "is_return_eligible",
            "created_at",
            "updated_at",
        ]
        read_only_fields = fields

    def get_items_summary(self, obj) -> list[dict]:
        # Pre-fetched items if available
        items = getattr(obj, "_prefetched_items", None)
        if items is None:
            items = obj.items.all()[:4]
        return [
            {
                "id": str(item.id),
                "product_name": item.product_name,
                "quantity": item.quantity,
                "unit_price": str(item.unit_price),
                "line_total": str(item.line_total),
            }
            for item in items
        ]


class OrderDetailSerializer(serializers.ModelSerializer):
    items = OrderItemSerializer(many=True, read_only=True)
    return_requests = OrderReturnRequestSerializer(many=True, read_only=True)
    is_cancellable = serializers.BooleanField(read_only=True)
    is_return_eligible = serializers.BooleanField(read_only=True)

    class Meta:
        model = Order
        fields = [
            "id",
            "order_number",
            "status",
            "payment_status",
            "fulfillment_status",
            "subtotal",
            "shipping_fee",
            "discount_amount",
            "tax_amount",
            "total",
            "currency",
            "shipping_address",
            "cancellation_reason",
            "cancelled_at",
            "is_archived",
            "archived_at",
            "invoice_number",
            "is_cancellable",
            "is_return_eligible",
            "items",
            "return_requests",
            "created_at",
            "updated_at",
        ]
        read_only_fields = fields
