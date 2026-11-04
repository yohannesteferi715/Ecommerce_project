"""
Payment API Serializers
=======================
"""

from rest_framework import serializers
from project_apps.payments.models import Payment


class InitializePaymentSerializer(serializers.Serializer):
    order_id = serializers.UUIDField(required=True)
    return_url = serializers.URLField(required=False, allow_blank=True)
    idempotency_key = serializers.CharField(
        max_length=128,
        required=False,
        allow_blank=True,
    )


class PaymentDetailSerializer(serializers.ModelSerializer):
    order = serializers.UUIDField(source="order.id", read_only=True)
    order_id = serializers.UUIDField(source="order.id", read_only=True)
    order_number = serializers.CharField(source="order.order_number", read_only=True)
    order_status = serializers.CharField(source="order.status", read_only=True)
    order_payment_status = serializers.CharField(source="order.payment_status", read_only=True)

    class Meta:
        model = Payment
        fields = [
            "id",
            "order",
            "order_id",
            "order_number",
            "order_status",
            "order_payment_status",
            "merchant_reference",
            "chapa_reference",
            "amount",
            "currency",
            "checkout_url",
            "payment_method",
            "status",
            "environment",
            "created_at",
            "updated_at",
            "paid_at",
        ]
        read_only_fields = fields
