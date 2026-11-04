"""
Payment Models
==============
Payment          — records one payment attempt for an order via Chapa API v2
WebhookDelivery  — stores authenticated incoming webhooks for audit and idempotency
"""

from __future__ import annotations

import secrets
import uuid

from django.conf import settings
from django.core.validators import MinValueValidator
from django.db import models
from django.utils import timezone


def generate_merchant_reference() -> str:
    """
    Generate a unique merchant reference under Chapa's 20-character limit.
    Format: YP + YYMMDD (6) + random hex (10) = 18 characters.
    """
    date_part = timezone.now().strftime("%y%m%d")
    suffix = secrets.token_hex(5).upper()
    return f"YP{date_part}{suffix}"


class Payment(models.Model):
    class Status(models.TextChoices):
        PENDING = "PENDING", "Pending"
        SUCCESS = "SUCCESS", "Success"
        FAILED = "FAILED", "Failed"
        CANCELLED = "CANCELLED", "Cancelled"
        INCOMPLETE = "INCOMPLETE", "Incomplete"
        BLOCKED = "BLOCKED", "Blocked"
        AUTH_NEEDED = "AUTH_NEEDED", "Authentication Needed"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.PROTECT,
        related_name="payments",
    )
    order = models.ForeignKey(
        "orders.Order",
        on_delete=models.PROTECT,
        related_name="payments",
    )
    merchant_reference = models.CharField(
        max_length=20,
        unique=True,
        db_index=True,
        default=generate_merchant_reference,
    )
    chapa_reference = models.CharField(
        max_length=100,
        blank=True,
        default="",
        db_index=True,
    )
    idempotency_key = models.CharField(
        max_length=128,
        blank=True,
        default="",
        db_index=True,
    )
    amount = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        validators=[MinValueValidator(0)],
    )
    currency = models.CharField(max_length=3, default="ETB")
    checkout_url = models.URLField(max_length=500, blank=True, default="")
    payment_method = models.CharField(max_length=50, blank=True, default="")
    status = models.CharField(
        max_length=24,
        choices=Status.choices,
        default=Status.PENDING,
        db_index=True,
    )
    environment = models.CharField(max_length=20, default="test")
    chapa_response = models.JSONField(default=dict, blank=True)
    verification_response = models.JSONField(default=dict, blank=True)
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)
    updated_at = models.DateTimeField(auto_now=True)
    paid_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ["-created_at"]
        constraints = [
            models.CheckConstraint(
                check=models.Q(amount__gte=0),
                name="payment_amount_gte_0",
            ),
        ]

    def __str__(self) -> str:
        return f"Payment({self.merchant_reference}, {self.currency} {self.amount}, [{self.status}])"

    @property
    def is_successful(self) -> bool:
        return self.status == self.Status.SUCCESS

    @property
    def is_terminal(self) -> bool:
        return self.status in {self.Status.SUCCESS, self.Status.FAILED, self.Status.CANCELLED}

    @property
    def amount_in_cents(self) -> int:
        """Return amount as integer cents for Chapa v2 API (e.g. 100.50 -> 10050)."""
        return int((self.amount * 100).to_integral_value())


class WebhookDelivery(models.Model):
    """
    Durable log of incoming webhook events to enforce signature audit
    and duplicate notification idempotency.
    """

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    raw_body_hash = models.CharField(
        max_length=64,
        unique=True,
        db_index=True,
        help_text="SHA-256 hash of the exact raw request payload",
    )
    event_type = models.CharField(
        max_length=64,
        blank=True,
        default="",
        db_index=True,
    )
    merchant_reference = models.CharField(
        max_length=64,
        blank=True,
        default="",
        db_index=True,
    )
    chapa_reference = models.CharField(
        max_length=100,
        blank=True,
        default="",
        db_index=True,
    )
    status = models.CharField(max_length=32, blank=True, default="")
    is_valid_signature = models.BooleanField(default=False)
    processed_successfully = models.BooleanField(default=False)
    processing_error = models.TextField(blank=True, default="")
    payload = models.JSONField(default=dict, blank=True)
    headers = models.JSONField(default=dict, blank=True)
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)

    class Meta:
        ordering = ["-created_at"]
        verbose_name_plural = "Webhook Deliveries"

    def __str__(self) -> str:
        return f"WebhookDelivery({self.event_type}, {self.merchant_reference}, valid={self.is_valid_signature})"
