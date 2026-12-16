"""
Unit tests for ChapaService (API v2).
"""

from decimal import Decimal
from unittest.mock import MagicMock, patch
import hashlib
import hmac

from django.test import SimpleTestCase
import requests

from project_apps.payments.exceptions import (
    ChapaAPIError,
    ChapaConnectionError,
    PaymentConfigurationError,
    PaymentValidationError,
)
from project_apps.payments.services.chapa import ChapaService


class ChapaServiceUnitTests(SimpleTestCase):
    def setUp(self):
        self.secret_key = "CHASECK_TEST-fake-secret-key"
        self.webhook_secret = "test-webhook-secret-xyz"
        self.service = ChapaService(
            secret_key=self.secret_key,
            webhook_secret=self.webhook_secret,
            base_url="https://api.chapa.global",
            environment="test",
        )

    def test_configuration_validation(self):
        invalid_service = ChapaService(secret_key="")
        with self.assertRaises(PaymentConfigurationError):
            invalid_service.validate_configuration()

    def test_decimal_to_cents_conversion(self):
        # 100 ETB -> 10000 cents
        self.assertEqual(ChapaService.decimal_to_cents(Decimal("100.00")), 10000)
        self.assertEqual(ChapaService.decimal_to_cents("45.50"), 4550)
        self.assertEqual(ChapaService.decimal_to_cents(12), 1200)

        # Zero or negative amount should raise PaymentValidationError
        with self.assertRaises(PaymentValidationError):
            ChapaService.decimal_to_cents(Decimal("0.00"))
        with self.assertRaises(PaymentValidationError):
            ChapaService.decimal_to_cents(Decimal("-10.00"))

    def test_cents_to_decimal_conversion(self):
        self.assertEqual(ChapaService.cents_to_decimal(10000), Decimal("100.00"))
        self.assertEqual(ChapaService.cents_to_decimal(4550), Decimal("45.50"))

    @patch("project_apps.payments.services.chapa.requests.post")
    def test_initialize_hosted_payment_success(self, mock_post):
        mock_response = MagicMock()
        mock_response.status_code = 200
        mock_response.json.return_value = {
            "message": "Hosted Link",
            "status": "success",
            "data": {
                "checkout_url": "https://checkout.chapa.co/checkout/payment/12345",
                "chapa_reference": "CHAPA-REF-12345",
            },
        }
        mock_post.return_value = mock_response

        res = self.service.initialize_hosted_payment(
            amount=Decimal("150.75"),
            currency="ETB",
            merchant_reference="YP261102A1B2C3D4",
            customer={
                "first_name": "Abebe",
                "last_name": "Bikila",
                "email": "abebe@example.com",
                "phone_number": "251911223344",
            },
            return_url="http://localhost:3000/payment/return",
            callback_url="http://localhost:8000/api/payments/chapa/webhook/",
        )

        self.assertIn("data", res)
        self.assertEqual(
            res["data"]["checkout_url"],
            "https://checkout.chapa.co/checkout/payment/12345",
        )

        # Verify posted payload
        call_kwargs = mock_post.call_args[1]
        json_payload = call_kwargs["json"]
        self.assertEqual(json_payload["amount"], 15075)  # in integer cents
        self.assertEqual(json_payload["currency"], "ETB")
        self.assertEqual(json_payload["merchant_reference"], "YP261102A1B2C3D4")
        self.assertEqual(json_payload["customer"]["email"], "abebe@example.com")

        # Verify headers
        headers = call_kwargs["headers"]
        self.assertEqual(headers["Authorization"], f"Bearer {self.secret_key}")

    def test_initialize_merchant_reference_length_limit(self):
        # Must raise error if merchant_reference exceeds 20 characters
        with self.assertRaises(PaymentValidationError):
            self.service.initialize_hosted_payment(
                amount=Decimal("100.00"),
                currency="ETB",
                merchant_reference="A" * 21,
                customer={"email": "test@example.com"},
            )

    @patch("project_apps.payments.services.chapa.requests.post")
    def test_initialize_hosted_payment_api_error(self, mock_post):
        mock_response = MagicMock()
        mock_response.status_code = 400
        mock_response.json.return_value = {
            "message": "Invalid currency",
            "status": "failed",
        }
        mock_post.return_value = mock_response

        with self.assertRaises(ChapaAPIError) as ctx:
            self.service.initialize_hosted_payment(
                amount=Decimal("100.00"),
                currency="INVALID",
                merchant_reference="YP261102123456",
                customer={"email": "test@example.com"},
            )
        self.assertEqual(ctx.exception.status_code, 400)
        self.assertIn("Invalid currency", str(ctx.exception))

    @patch("project_apps.payments.services.chapa.requests.post")
    def test_initialize_hosted_payment_timeout(self, mock_post):
        mock_post.side_effect = requests.exceptions.Timeout("Connection timed out")
        with self.assertRaises(ChapaConnectionError):
            self.service.initialize_hosted_payment(
                amount=Decimal("100.00"),
                currency="ETB",
                merchant_reference="YP261102123456",
                customer={"email": "test@example.com"},
            )

    @patch("project_apps.payments.services.chapa.requests.get")
    def test_verify_payment_success(self, mock_get):
        mock_response = MagicMock()
        mock_response.status_code = 200
        mock_response.json.return_value = {
            "status": "success",
            "message": "Payment retrieved successful",
            "data": {
                "chapa_reference": "CHAPA123456789",
                "merchant_reference": "YP261102123456",
                "amount": 10000,
                "currency": "ETB",
                "status": "SUCCESS",
                "payment_method": "telebirr",
            },
        }
        mock_get.return_value = mock_response

        res = self.service.verify_payment("YP261102123456")
        self.assertEqual(res["data"]["status"], "SUCCESS")
        self.assertEqual(res["data"]["amount"], 10000)

        # Verify correct verification URL format
        expected_url = "https://api.chapa.global/v2/payments/YP261102123456/verify"
        self.assertEqual(mock_get.call_args[0][0], expected_url)

    def test_verify_webhook_signature_valid(self):
        raw_payload = b'{"event":"payment.success","merchant_reference":"YP123"}'
        computed = hmac.new(
            self.webhook_secret.encode("utf-8"),
            raw_payload,
            hashlib.sha256,
        ).hexdigest()

        self.assertTrue(
            self.service.verify_webhook_signature(
                raw_body=raw_payload,
                signature_header=computed,
            )
        )

    def test_verify_webhook_signature_invalid(self):
        raw_payload = b'{"event":"payment.success","merchant_reference":"YP123"}'
        self.assertFalse(
            self.service.verify_webhook_signature(
                raw_body=raw_payload,
                signature_header="invalid_signature_hash_12345",
            )
        )
        self.assertFalse(
            self.service.verify_webhook_signature(
                raw_body=raw_payload,
                signature_header=None,
            )
        )

    @patch("project_apps.payments.services.chapa.requests.post")
    def test_initialize_fallback_surfaces_real_chapa_co_error(self, mock_post):
        global_resp = MagicMock()
        global_resp.status_code = 401
        global_resp.text = '{"message": "Invalid API key or User does not exist"}'

        co_resp = MagicMock()
        co_resp.status_code = 400
        co_resp.text = '{"message": "Invalid callback_url"}'
        co_resp.json.return_value = {"message": "Invalid callback_url", "status": "failed"}

        mock_post.side_effect = [global_resp, co_resp]

        with self.assertRaises(ChapaAPIError) as ctx:
            self.service.initialize_hosted_payment(
                amount=Decimal("100.00"),
                currency="ETB",
                merchant_reference="YP261216FALLBACK1",
                customer={"email": "test@gmail.com"},
            )
        self.assertEqual(ctx.exception.status_code, 400)
        self.assertIn("Invalid callback_url", str(ctx.exception))
