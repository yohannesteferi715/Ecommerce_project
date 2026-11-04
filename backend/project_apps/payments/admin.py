from django.contrib import admin
from .models import Payment, WebhookDelivery


@admin.register(Payment)
class PaymentAdmin(admin.ModelAdmin):
    list_display = [
        "merchant_reference",
        "order",
        "user",
        "amount",
        "currency",
        "status",
        "environment",
        "payment_method",
        "created_at",
        "paid_at",
    ]
    list_filter = ["status", "environment", "currency", "created_at"]
    search_fields = [
        "merchant_reference",
        "chapa_reference",
        "order__order_number",
        "user__email",
    ]
    readonly_fields = [
        "id",
        "merchant_reference",
        "chapa_reference",
        "idempotency_key",
        "created_at",
        "updated_at",
        "paid_at",
        "chapa_response",
        "verification_response",
    ]


@admin.register(WebhookDelivery)
class WebhookDeliveryAdmin(admin.ModelAdmin):
    list_display = [
        "raw_body_hash",
        "event_type",
        "merchant_reference",
        "is_valid_signature",
        "processed_successfully",
        "created_at",
    ]
    list_filter = ["is_valid_signature", "processed_successfully", "created_at"]
    search_fields = ["merchant_reference", "chapa_reference", "raw_body_hash"]
    readonly_fields = [
        "id",
        "raw_body_hash",
        "event_type",
        "merchant_reference",
        "chapa_reference",
        "status",
        "is_valid_signature",
        "processed_successfully",
        "processing_error",
        "payload",
        "headers",
        "created_at",
    ]
