"""
Payment Orchestrator Service
============================
Coordinates payment lifecycle, Chapa API interactions, database persistence,
idempotent order fulfillment, and secure webhook processing.
"""

from __future__ import annotations

import hashlib
import json
import logging
import re
from decimal import Decimal
from typing import Any

from django.conf import settings
from django.db import transaction
from django.utils import timezone

from project_apps.orders.models import Order
from project_apps.orders.services import record_verified_payment_result
from project_apps.payments.exceptions import (
    ChapaVerificationMismatchError,
    DuplicateWebhookError,
    OrderNotEligibleForPayment,
    PaymentNotFoundError,
    PaymentValidationError,
    WebhookSignatureVerificationError,
)
from project_apps.payments.models import Payment, WebhookDelivery, generate_merchant_reference
from project_apps.payments.services.chapa import ChapaService, default_chapa_service

logger = logging.getLogger(__name__)


class PaymentOrchestrator:
    def __init__(self, chapa_service: ChapaService | None = None):
        self.chapa = chapa_service or default_chapa_service

    def initialize_order_payment(
        self,
        *,
        order_id: str | Any,
        user: Any,
        return_url: str | None = None,
        callback_url: str | None = None,
        idempotency_key: str | None = None,
    ) -> Payment:
        """
        Create and initialize a Chapa hosted payment for an order.
        Reuses existing pending attempts if safe and identical.
        """
        try:
            order = Order.objects.get(pk=order_id)
        except Order.DoesNotExist:
            raise PaymentNotFoundError(f"Order '{order_id}' does not exist.")

        # Permission check
        is_staff = getattr(user, "is_staff", False) or getattr(user, "is_superuser", False)
        if order.user_id != user.id and not is_staff:
            raise PaymentValidationError("You do not have permission to pay for this order.")

        # Order state validation
        if order.payment_status == Order.PaymentStatus.PAID:
            raise OrderNotEligibleForPayment("This order has already been paid.")

        if order.status == Order.Status.CANCELLED:
            raise OrderNotEligibleForPayment("Cannot initiate payment for a cancelled order.")

        if order.total <= Decimal(0):
            raise PaymentValidationError("Order total must be greater than zero.")

        # Check for reusable pending payment
        if idempotency_key:
            existing = Payment.objects.filter(
                order=order,
                idempotency_key=idempotency_key,
                status=Payment.Status.PENDING,
            ).first()
            if existing and existing.checkout_url:
                logger.info(
                    "Reusing pending payment attempt for order %s (ref=%s)",
                    order.order_number,
                    existing.merchant_reference,
                )
                return existing

        # Build customer details from shipping address and user
        shipping = order.shipping_address or {}
        full_name = shipping.get("full_name", "").strip() or getattr(user, "full_name", "").strip()
        name_parts = full_name.split() if full_name else []
        first_name = name_parts[0] if name_parts else "Valued"
        last_name = " ".join(name_parts[1:]) if len(name_parts) > 1 else "Customer"

        # Sanitize phone number: strip formatting chars, keep only digits and leading +
        raw_phone = shipping.get("phone", "").strip()
        digits_only = re.sub(r"[\s\-().]", "", raw_phone)
        # Validate it looks like a real phone number (7–15 digits)
        if re.match(r"^\+?[0-9]{7,15}$", digits_only):
            phone = digits_only
        else:
            # Fallback: log the bad value and use a valid placeholder
            logger.warning(
                "Order %s has invalid phone '%s' — using placeholder for Chapa.",
                order.order_number,
                raw_phone,
            )
            phone = "251911000000"

        # Sanitize customer email (Chapa gateway requires standard public TLD like .com/.org)
        user_email = (getattr(user, "email", "") or "").strip()
        parts = user_email.split("@")
        if len(parts) == 2:
            uname, domain = parts
            if not any(domain.endswith(tld) for tld in (".com", ".org", ".net", ".io", ".co")):
                user_email = f"{uname}@gmail.com"
        else:
            user_email = "shopper@gmail.com"

        # Generate unique merchant reference (max 20 chars)
        merchant_ref = generate_merchant_reference()

        # Resolve URLs
        default_return = getattr(
            settings, "CHAPA_RETURN_URL", "http://localhost:3000/payment/return"
        )
        resolved_return = return_url or default_return
        # Append merchant_reference query param to return_url if not already present
        separator = "&" if "?" in resolved_return else "?"
        final_return_url = f"{resolved_return}{separator}merchant_reference={merchant_ref}"

        resolved_callback = callback_url or getattr(settings, "CHAPA_WEBHOOK_URL", "") or None

        # Call Chapa Hosted Checkout
        chapa_response = self.chapa.initialize_hosted_payment(
            amount=order.total,
            currency=order.currency or "ETB",
            merchant_reference=merchant_ref,
            customer={
                "first_name": first_name,
                "last_name": last_name,
                "email": user_email,
                "phone_number": phone,
            },
            callback_url=resolved_callback,
            return_url=final_return_url,
            meta={
                "order_id": str(order.id),
                "order_number": order.order_number,
                "user_id": str(user.id),
            },
            idempotency_key=idempotency_key or merchant_ref,
        )

        resp_data = chapa_response.get("data", {}) or {}
        checkout_url = resp_data.get("checkout_url", "")
        chapa_ref = resp_data.get("chapa_reference", "") or resp_data.get("reference", "")

        if not checkout_url:
            raise PaymentValidationError("Chapa API did not return a valid checkout URL.")

        payment = Payment.objects.create(
            user=user,
            order=order,
            merchant_reference=merchant_ref,
            chapa_reference=chapa_ref,
            idempotency_key=idempotency_key or merchant_ref,
            amount=order.total,
            currency=order.currency or "ETB",
            checkout_url=checkout_url,
            status=Payment.Status.PENDING,
            environment=self.chapa.environment,
            chapa_response=chapa_response,
        )

        # Mark order payment as pending if it was unpaid
        if order.payment_status == Order.PaymentStatus.UNPAID:
            order.payment_status = Order.PaymentStatus.PENDING
            order.save(update_fields=["payment_status", "updated_at"])

        return payment

    def verify_and_sync_payment(self, payment: Payment) -> Payment:
        """
        Verify transaction with Chapa server-side, validate amount/currency,
        and trigger idempotent order fulfillment on success.
        """
        reference = payment.merchant_reference or payment.chapa_reference
        if not reference:
            raise PaymentValidationError("Payment has no reference for verification.")

        verify_response = self.chapa.verify_payment(reference)
        data = verify_response.get("data", {}) or {}

        # Chapa reported values (supports both v2 cents and gateway decimal amounts)
        raw_status = str(data.get("status", "")).upper()
        reported_currency = str(data.get("currency", "")).upper()
        expected_cents = payment.amount_in_cents
        expected_currency = payment.currency.upper()

        reported_raw_amount = data.get("amount")
        try:
            dec_reported = Decimal(str(reported_raw_amount))
            if dec_reported == Decimal(expected_cents):
                reported_cents = expected_cents
            else:
                reported_cents = int((dec_reported * Decimal(100)).to_integral_value())
        except (TypeError, ValueError, Exception):
            reported_cents = None

        logger.info(
            "Verifying payment ref=%s: reported_status=%s, reported_cents=%s (expected_cents=%s)",
            payment.merchant_reference,
            raw_status,
            reported_cents,
            expected_cents,
        )

        # Amount and currency validation on successful reported payment
        if raw_status in {"SUCCESS", "PAID"}:
            if reported_cents is not None and reported_cents != expected_cents:
                msg = (
                    f"Amount mismatch for payment {payment.merchant_reference}: "
                    f"expected {expected_cents} cents, Chapa reported {reported_cents} cents."
                )
                logger.error(msg)
                raise ChapaVerificationMismatchError(msg)

            if reported_currency and reported_currency != expected_currency:
                msg = (
                    f"Currency mismatch for payment {payment.merchant_reference}: "
                    f"expected {expected_currency}, Chapa reported {reported_currency}."
                )
                logger.error(msg)
                raise ChapaVerificationMismatchError(msg)

        with transaction.atomic():
            # Lock payment record
            locked_payment = Payment.objects.select_for_update().get(pk=payment.pk)
            locked_payment.verification_response = verify_response
            locked_payment.chapa_reference = (
                data.get("chapa_reference") or data.get("reference") or locked_payment.chapa_reference
            )
            locked_payment.payment_method = (
                data.get("payment_method") or data.get("method") or locked_payment.payment_method
            )

            # Guard against out-of-order event downgrading an already PAID order or SUCCESS payment
            order = locked_payment.order
            if order.payment_status == Order.PaymentStatus.PAID or locked_payment.status == Payment.Status.SUCCESS:
                if raw_status not in {"SUCCESS", "PAID"}:
                    logger.info(
                        "Order %s or payment %s is already PAID/SUCCESS. Ignoring downgrade to %s.",
                        order.order_number,
                        locked_payment.merchant_reference,
                        raw_status,
                    )
                    locked_payment.save(
                        update_fields=[
                            "chapa_reference",
                            "payment_method",
                            "verification_response",
                            "updated_at",
                        ]
                    )
                    return locked_payment

            if raw_status in {"SUCCESS", "PAID"}:
                if locked_payment.status != Payment.Status.SUCCESS:
                    locked_payment.status = Payment.Status.SUCCESS
                    locked_payment.paid_at = timezone.now()
                    locked_payment.save(
                        update_fields=[
                            "status",
                            "paid_at",
                            "chapa_reference",
                            "payment_method",
                            "verification_response",
                            "updated_at",
                        ]
                    )
                    # Trigger idempotent order fulfillment
                    record_verified_payment_result(
                        order_id=locked_payment.order_id,
                        result=Order.PaymentStatus.PAID,
                    )
                    logger.info(
                        "Order %s successfully marked PAID via verified payment %s",
                        locked_payment.order.order_number,
                        locked_payment.merchant_reference,
                    )
            elif "FAIL" in raw_status:
                if locked_payment.status != Payment.Status.FAILED:
                    locked_payment.status = Payment.Status.FAILED
                    locked_payment.save(
                        update_fields=[
                            "status",
                            "chapa_reference",
                            "verification_response",
                            "updated_at",
                        ]
                    )
                    record_verified_payment_result(
                        order_id=locked_payment.order_id,
                        result=Order.PaymentStatus.FAILED,
                    )
            elif "CANCEL" in raw_status:
                locked_payment.status = Payment.Status.CANCELLED
                locked_payment.save(
                    update_fields=[
                        "status",
                        "verification_response",
                        "updated_at",
                    ]
                )
            else:
                locked_payment.save(
                    update_fields=[
                        "chapa_reference",
                        "verification_response",
                        "updated_at",
                    ]
                )

            return locked_payment

    def process_webhook_delivery(
        self,
        *,
        raw_body: bytes,
        headers: dict[str, str],
    ) -> tuple[bool, str, Payment | None]:
        """
        Authenticate, record, and process an asynchronous webhook event from Chapa.
        Enforces idempotency and server-side verification before order updates.
        """
        # Look for signature in common header casing variations
        sig_header = (
            headers.get("X-Chapa-Signature")
            or headers.get("x-chapa-signature")
            or headers.get("HTTP_X_CHAPA_SIGNATURE")
            or headers.get("chapa-signature")
            or headers.get("Chapa-Signature")
        )

        body_hash = hashlib.sha256(raw_body).hexdigest()

        # Check for duplicate delivery
        existing_delivery = WebhookDelivery.objects.filter(raw_body_hash=body_hash).first()
        if existing_delivery and existing_delivery.processed_successfully:
            logger.info("Webhook %s already processed successfully. Skipping.", body_hash)
            return True, "Webhook already processed.", None

        # Verify HMAC signature
        is_valid = self.chapa.verify_webhook_signature(
            raw_body=raw_body,
            signature_header=sig_header,
        )

        if not is_valid:
            logger.warning("Rejected webhook %s due to invalid signature.", body_hash)
            WebhookDelivery.objects.update_or_create(
                raw_body_hash=body_hash,
                defaults={
                    "is_valid_signature": False,
                    "processed_successfully": False,
                    "processing_error": "Invalid HMAC signature.",
                    "headers": {k: str(v) for k, v in headers.items() if "auth" not in k.lower()},
                },
            )
            raise WebhookSignatureVerificationError("Invalid or missing webhook signature.")

        # Parse JSON
        try:
            payload = json.loads(raw_body.decode("utf-8"))
        except Exception as exc:
            raise PaymentValidationError(f"Invalid JSON payload: {exc}") from exc

        event_type = payload.get("event") or payload.get("type", "")
        merchant_ref = (
            payload.get("merchant_reference")
            or payload.get("tx_ref")
            or payload.get("trx_ref")
            or ""
        )
        chapa_ref = payload.get("chapa_reference") or payload.get("reference") or ""
        event_status = payload.get("status", "")

        delivery, _ = WebhookDelivery.objects.update_or_create(
            raw_body_hash=body_hash,
            defaults={
                "event_type": event_type,
                "merchant_reference": merchant_ref,
                "chapa_reference": chapa_ref,
                "status": event_status,
                "is_valid_signature": True,
                "payload": payload,
                "headers": {k: str(v) for k, v in headers.items() if "auth" not in k.lower()},
            },
        )

        # Locate associated payment
        payment = None
        if merchant_ref:
            payment = Payment.objects.filter(merchant_reference=merchant_ref).first()
        if not payment and chapa_ref:
            payment = Payment.objects.filter(chapa_reference=chapa_ref).first()

        if not payment:
            logger.warning(
                "Webhook received for unknown reference: merchant=%s, chapa=%s",
                merchant_ref,
                chapa_ref,
            )
            delivery.processing_error = "Associated payment record not found."
            delivery.save(update_fields=["processing_error"])
            return True, "Payment record not found for webhook reference.", None

        # Verify against Chapa API before updating payment / order
        try:
            updated_payment = self.verify_and_sync_payment(payment)
            delivery.processed_successfully = True
            delivery.save(update_fields=["processed_successfully"])
            return True, "Webhook processed and payment verified.", updated_payment
        except Exception as exc:
            logger.error("Error processing verified webhook for %s: %s", merchant_ref, exc)
            delivery.processing_error = str(exc)
            delivery.save(update_fields=["processing_error"])
            raise


# Default singleton
default_payment_orchestrator = PaymentOrchestrator()
