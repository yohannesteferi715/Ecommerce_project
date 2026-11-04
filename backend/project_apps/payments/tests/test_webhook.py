"""
Integration tests for Chapa Webhook endpoint:
- POST /api/payments/chapa/webhook/
"""

from decimal import Decimal
import hashlib
import hmac
import json
from unittest.mock import patch

from django.conf import settings
from django.contrib.auth import get_user_model
from django.test import TestCase, override_settings
from rest_framework import status
from rest_framework.test import APIClient

from project_apps.orders.models import Order
from project_apps.payments.models import Payment, WebhookDelivery

User = get_user_model()


@override_settings(
    CHAPA_SECRET_KEY="test-secret-key",
    CHAPA_WEBHOOK_SECRET="test-webhook-secret-key",
)
class ChapaWebhookTests(TestCase):
    def setUp(self):
        self.webhook_secret = "test-webhook-secret-key"
        self.client = APIClient()

        self.user = User.objects.create_user(
            email="shopper@example.com",
            full_name="Shopper Name",
            password="testpass123",
        )

        self.order = Order.objects.create(
            user=self.user,
            subtotal=Decimal("100.00"),
            shipping_fee=Decimal("0.00"),
            tax_amount=Decimal("0.00"),
            discount_amount=Decimal("0.00"),
            total=Decimal("100.00"),
            currency="ETB",
            shipping_address={
                "full_name": "Shopper Name",
                "line1": "Bole",
                "city": "Addis Ababa",
                "country": "ET",
                "postal_code": "1000",
            },
        )

        self.payment = Payment.objects.create(
            user=self.user,
            order=self.order,
            merchant_reference="YP261102WEBHOOK1",
            amount=self.order.total,
            currency="ETB",
            status=Payment.Status.PENDING,
        )

    def _sign_payload(self, raw_bytes: bytes, secret: str = None) -> str:
        key = (secret or self.webhook_secret).encode("utf-8")
        return hmac.new(key, raw_bytes, hashlib.sha256).hexdigest()

    def test_webhook_missing_signature_rejected(self):
        payload = json.dumps({"event": "payment.success"}).encode("utf-8")
        res = self.client.post(
            "/api/payments/chapa/webhook/",
            data=payload,
            content_type="application/json",
        )
        self.assertEqual(res.status_code, status.HTTP_401_UNAUTHORIZED)
        self.assertIn("Invalid or missing webhook signature", res.data["error"])

    def test_webhook_invalid_signature_rejected(self):
        payload = json.dumps({"event": "payment.success"}).encode("utf-8")
        res = self.client.post(
            "/api/payments/chapa/webhook/",
            data=payload,
            content_type="application/json",
            HTTP_X_CHAPA_SIGNATURE="tampered_signature_12345",
        )
        self.assertEqual(res.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_webhook_unknown_reference_returns_200_safely(self):
        payload_dict = {
            "webhook_type": "payment",
            "event": "payment.success",
            "status": "success",
            "merchant_reference": "YP_UNKNOWN_REF_999",
            "chapa_reference": "CHAPA_UNKNOWN_999",
        }
        raw_body = json.dumps(payload_dict).encode("utf-8")
        sig = self._sign_payload(raw_body)

        res = self.client.post(
            "/api/payments/chapa/webhook/",
            data=raw_body,
            content_type="application/json",
            HTTP_X_CHAPA_SIGNATURE=sig,
        )

        self.assertEqual(res.status_code, status.HTTP_200_OK)
        # Logged in WebhookDelivery table
        self.assertTrue(
            WebhookDelivery.objects.filter(
                merchant_reference="YP_UNKNOWN_REF_999"
            ).exists()
        )

    @patch("project_apps.payments.services.chapa.ChapaService.verify_payment")
    def test_webhook_valid_signature_processes_and_fulfills(self, mock_verify):
        mock_verify.return_value = {
            "status": "success",
            "data": {
                "chapa_reference": "CHAPA_WH_VERIFIED",
                "merchant_reference": self.payment.merchant_reference,
                "amount": self.payment.amount_in_cents,  # 10000 cents
                "currency": "ETB",
                "status": "SUCCESS",
                "payment_method": "cbebirr",
            },
        }

        payload_dict = {
            "webhook_type": "payment",
            "event": "payment.success",
            "status": "success",
            "mode": "test",
            "currency": "ETB",
            "amount": "10000",
            "merchant_reference": self.payment.merchant_reference,
            "chapa_reference": "CHAPA_WH_VERIFIED",
        }
        raw_body = json.dumps(payload_dict).encode("utf-8")
        sig = self._sign_payload(raw_body)

        res = self.client.post(
            "/api/payments/chapa/webhook/",
            data=raw_body,
            content_type="application/json",
            HTTP_X_CHAPA_SIGNATURE=sig,
        )

        self.assertEqual(res.status_code, status.HTTP_200_OK)

        self.payment.refresh_from_db()
        self.assertEqual(self.payment.status, Payment.Status.SUCCESS)
        self.assertEqual(self.payment.payment_method, "cbebirr")
        self.assertIsNotNone(self.payment.paid_at)

        self.order.refresh_from_db()
        self.assertEqual(self.order.payment_status, Order.PaymentStatus.PAID)
        self.assertEqual(self.order.status, Order.Status.CONFIRMED)

    @patch("project_apps.payments.services.chapa.ChapaService.verify_payment")
    def test_webhook_duplicate_delivery_idempotent(self, mock_verify):
        mock_verify.return_value = {
            "status": "success",
            "data": {
                "chapa_reference": "CHAPA_WH_VERIFIED",
                "merchant_reference": self.payment.merchant_reference,
                "amount": self.payment.amount_in_cents,
                "currency": "ETB",
                "status": "SUCCESS",
            },
        }

        payload_dict = {
            "webhook_type": "payment",
            "event": "payment.success",
            "status": "success",
            "merchant_reference": self.payment.merchant_reference,
        }
        raw_body = json.dumps(payload_dict).encode("utf-8")
        sig = self._sign_payload(raw_body)

        # First delivery
        res1 = self.client.post(
            "/api/payments/chapa/webhook/",
            data=raw_body,
            content_type="application/json",
            HTTP_X_CHAPA_SIGNATURE=sig,
        )
        self.assertEqual(res1.status_code, status.HTTP_200_OK)
        self.assertEqual(mock_verify.call_count, 1)

        # Second (duplicate) delivery with identical raw bytes
        res2 = self.client.post(
            "/api/payments/chapa/webhook/",
            data=raw_body,
            content_type="application/json",
            HTTP_X_CHAPA_SIGNATURE=sig,
        )
        self.assertEqual(res2.status_code, status.HTTP_200_OK)
        self.assertIn("already processed", res2.data["message"])

        # verify endpoint must NOT be called again
        self.assertEqual(mock_verify.call_count, 1)

    @patch("project_apps.payments.services.chapa.ChapaService.verify_payment")
    def test_out_of_order_webhook_does_not_downgrade_paid_order(self, mock_verify):
        # Pre-mark order and payment as already SUCCESS / PAID
        self.payment.status = Payment.Status.SUCCESS
        self.payment.save(update_fields=["status"])
        self.order.payment_status = Order.PaymentStatus.PAID
        self.order.status = Order.Status.CONFIRMED
        self.order.save(update_fields=["payment_status", "status"])

        # Simulated delayed failure event
        mock_verify.return_value = {
            "status": "success",
            "data": {
                "status": "FAILED",
                "merchant_reference": self.payment.merchant_reference,
            },
        }

        payload_dict = {
            "webhook_type": "payment",
            "event": "payment.failed",
            "status": "failed",
            "merchant_reference": self.payment.merchant_reference,
        }
        raw_body = json.dumps(payload_dict).encode("utf-8")
        sig = self._sign_payload(raw_body)

        res = self.client.post(
            "/api/payments/chapa/webhook/",
            data=raw_body,
            content_type="application/json",
            HTTP_X_CHAPA_SIGNATURE=sig,
        )
        self.assertEqual(res.status_code, status.HTTP_200_OK)

        # Order must remain PAID (fulfillment protected against downgrade!)
        self.order.refresh_from_db()
        self.assertEqual(self.order.payment_status, Order.PaymentStatus.PAID)
