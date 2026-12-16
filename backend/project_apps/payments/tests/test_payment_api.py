"""
Integration tests for Payment API endpoints:
- POST /api/payments/initialize/
- GET /api/payments/<id>/verify/
- GET /api/payments/<id>/status/
- GET /api/payments/by-reference/<merchant_reference>/
"""

from decimal import Decimal
from unittest.mock import patch

from django.contrib.auth import get_user_model
from django.test import TestCase
from rest_framework import status
from rest_framework.test import APIClient

from project_apps.orders.models import Order
from project_apps.payments.models import Payment

User = get_user_model()


class PaymentAPITests(TestCase):
    def setUp(self):
        self.user = User.objects.create_user(
            email="shopper@example.com",
            full_name="Shopper Name",
            password="testpass123",
        )
        self.other_user = User.objects.create_user(
            email="other@example.com",
            full_name="Other User",
            password="testpass123",
        )
        self.staff_user = User.objects.create_user(
            email="admin@example.com",
            full_name="Staff Admin",
            password="testpass123",
            is_staff=True,
        )

        self.client = APIClient()
        self.client.force_authenticate(user=self.user)

        self.order = Order.objects.create(
            user=self.user,
            subtotal=Decimal("200.00"),
            shipping_fee=Decimal("10.00"),
            tax_amount=Decimal("0.00"),
            discount_amount=Decimal("0.00"),
            total=Decimal("210.00"),
            currency="ETB",
            shipping_address={
                "full_name": "Shopper Name",
                "line1": "Bole Subcity",
                "city": "Addis Ababa",
                "country": "ET",
                "postal_code": "1000",
                "phone": "251911223344",
            },
        )

    def test_initialize_unauthenticated_fails(self):
        anonymous_client = APIClient()
        res = anonymous_client.post("/api/payments/initialize/", {"order_id": str(self.order.id)})
        self.assertEqual(res.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_initialize_invalid_order_fails(self):
        res = self.client.post("/api/payments/initialize/", {"order_id": "00000000-0000-0000-0000-000000000000"})
        self.assertEqual(res.status_code, status.HTTP_404_NOT_FOUND)

    def test_initialize_other_users_order_forbidden(self):
        other_client = APIClient()
        other_client.force_authenticate(user=self.other_user)
        res = other_client.post("/api/payments/initialize/", {"order_id": str(self.order.id)})
        self.assertEqual(res.status_code, status.HTTP_400_BAD_REQUEST)

    def test_initialize_already_paid_order_fails(self):
        self.order.payment_status = Order.PaymentStatus.PAID
        self.order.save(update_fields=["payment_status"])

        res = self.client.post("/api/payments/initialize/", {"order_id": str(self.order.id)})
        self.assertEqual(res.status_code, status.HTTP_409_CONFLICT)
        self.assertIn("already been paid", res.data["detail"])

    def test_initialize_cancelled_order_fails(self):
        self.order.status = Order.Status.CANCELLED
        self.order.save(update_fields=["status"])

        res = self.client.post("/api/payments/initialize/", {"order_id": str(self.order.id)})
        self.assertEqual(res.status_code, status.HTTP_409_CONFLICT)
        self.assertIn("cancelled", res.data["detail"])

    @patch("project_apps.payments.services.chapa.ChapaService.initialize_hosted_payment")
    def test_initialize_payment_success(self, mock_chapa):
        mock_chapa.return_value = {
            "status": "success",
            "message": "Hosted Link",
            "data": {
                "checkout_url": "https://checkout.chapa.co/checkout/payment/mock123",
                "chapa_reference": "CHAPA-MOCK-123",
            },
        }

        res = self.client.post(
            "/api/payments/initialize/",
            {
                "order_id": str(self.order.id),
                "return_url": "http://localhost:3000/payment/return",
                "idempotency_key": "idemp-test-key-1",
            },
        )

        self.assertEqual(res.status_code, status.HTTP_201_CREATED)
        self.assertTrue(res.data["success"])
        payment_data = res.data["data"]
        self.assertEqual(payment_data["checkout_url"], "https://checkout.chapa.co/checkout/payment/mock123")
        self.assertEqual(payment_data["amount"], "210.00")
        self.assertEqual(payment_data["currency"], "ETB")
        self.assertEqual(payment_data["status"], "PENDING")

        # Verify Payment record in database
        payment = Payment.objects.get(pk=payment_data["id"])
        self.assertEqual(payment.order, self.order)
        self.assertEqual(payment.user, self.user)
        self.assertEqual(payment.status, Payment.Status.PENDING)

        # Order payment status moved to PENDING
        self.order.refresh_from_db()
        self.assertEqual(self.order.payment_status, Order.PaymentStatus.PENDING)

    @patch("project_apps.payments.services.chapa.ChapaService.initialize_hosted_payment")
    def test_initialize_idempotency_reuses_pending(self, mock_chapa):
        mock_chapa.return_value = {
            "status": "success",
            "message": "Hosted Link",
            "data": {
                "checkout_url": "https://checkout.chapa.co/checkout/payment/mock123",
                "chapa_reference": "CHAPA-MOCK-123",
            },
        }

        # First request
        res1 = self.client.post(
            "/api/payments/initialize/",
            {"order_id": str(self.order.id), "idempotency_key": "idemp-test-reuse"},
        )
        self.assertEqual(res1.status_code, status.HTTP_201_CREATED)
        ref1 = res1.data["data"]["merchant_reference"]

        # Second request with same idempotency_key
        res2 = self.client.post(
            "/api/payments/initialize/",
            {"order_id": str(self.order.id), "idempotency_key": "idemp-test-reuse"},
        )
        self.assertEqual(res2.status_code, status.HTTP_201_CREATED)
        ref2 = res2.data["data"]["merchant_reference"]

        # Same payment record returned, only 1 external Chapa call made
        self.assertEqual(ref1, ref2)
        mock_chapa.assert_called_once()
        self.assertEqual(Payment.objects.filter(order=self.order).count(), 1)

    @patch("project_apps.payments.services.chapa.ChapaService.verify_payment")
    def test_verify_payment_success_fulfills_order(self, mock_verify):
        payment = Payment.objects.create(
            user=self.user,
            order=self.order,
            merchant_reference="YP261102A1B2C3",
            amount=self.order.total,
            currency="ETB",
            status=Payment.Status.PENDING,
        )

        mock_verify.return_value = {
            "status": "success",
            "data": {
                "chapa_reference": "CHAPA_VERIFIED_123",
                "merchant_reference": payment.merchant_reference,
                "amount": payment.amount_in_cents,  # in cents: 21000
                "currency": "ETB",
                "status": "SUCCESS",
                "payment_method": "telebirr",
            },
        }

        res = self.client.get(f"/api/payments/{payment.id}/verify/")
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertEqual(res.data["data"]["status"], "SUCCESS")

        payment.refresh_from_db()
        self.assertEqual(payment.status, Payment.Status.SUCCESS)
        self.assertIsNotNone(payment.paid_at)
        self.assertEqual(payment.payment_method, "telebirr")

        # Associated order updated
        self.order.refresh_from_db()
        self.assertEqual(self.order.payment_status, Order.PaymentStatus.PAID)
        self.assertEqual(self.order.status, Order.Status.CONFIRMED)

    @patch("project_apps.payments.services.chapa.ChapaService.verify_payment")
    def test_verify_payment_amount_mismatch_rejected(self, mock_verify):
        payment = Payment.objects.create(
            user=self.user,
            order=self.order,
            merchant_reference="YP261102A1B2C3",
            amount=self.order.total,  # 210.00 ETB = 21000 cents
            currency="ETB",
            status=Payment.Status.PENDING,
        )

        mock_verify.return_value = {
            "status": "success",
            "data": {
                "status": "SUCCESS",
                "amount": 5000,  # Only 50.00 ETB paid! Mismatch!
                "currency": "ETB",
            },
        }

        res = self.client.get(f"/api/payments/{payment.id}/verify/")
        self.assertEqual(res.status_code, status.HTTP_409_CONFLICT)
        self.assertIn("Amount mismatch", res.data["detail"])

        # Order must NOT be marked paid!
        self.order.refresh_from_db()
        self.assertNotEqual(self.order.payment_status, Order.PaymentStatus.PAID)

    @patch("project_apps.payments.services.chapa.ChapaService.verify_payment")
    def test_verify_payment_currency_mismatch_rejected(self, mock_verify):
        payment = Payment.objects.create(
            user=self.user,
            order=self.order,
            merchant_reference="YP261102A1B2C3",
            amount=self.order.total,
            currency="ETB",
            status=Payment.Status.PENDING,
        )

        mock_verify.return_value = {
            "status": "success",
            "data": {
                "status": "SUCCESS",
                "amount": payment.amount_in_cents,
                "currency": "USD",  # Mismatch!
            },
        }

        res = self.client.get(f"/api/payments/{payment.id}/verify/")
        self.assertEqual(res.status_code, status.HTTP_409_CONFLICT)
        self.assertIn("Currency mismatch", res.data["detail"])

    def test_payment_status_endpoint(self):
        payment = Payment.objects.create(
            user=self.user,
            order=self.order,
            merchant_reference="YP261102STATUS",
            amount=self.order.total,
            currency="ETB",
            status=Payment.Status.PENDING,
        )

        res = self.client.get(f"/api/payments/{payment.id}/status/")
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertEqual(res.data["data"]["status"], "PENDING")

    @patch("project_apps.payments.services.chapa.ChapaService.verify_payment")
    def test_payment_by_reference_endpoint(self, mock_verify):
        payment = Payment.objects.create(
            user=self.user,
            order=self.order,
            merchant_reference="YP261102REFTEST",
            amount=self.order.total,
            currency="ETB",
            status=Payment.Status.PENDING,
        )

        mock_verify.return_value = {
            "status": "success",
            "data": {
                "status": "SUCCESS",
                "amount": payment.amount_in_cents,
                "currency": "ETB",
            },
        }

        res = self.client.get(f"/api/payments/by-reference/{payment.merchant_reference}/")
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertEqual(res.data["data"]["status"], "SUCCESS")

    @patch("project_apps.payments.services.chapa.ChapaService.verify_payment")
    def test_payment_verify_post_method_supported(self, mock_verify):
        payment = Payment.objects.create(
            user=self.user,
            order=self.order,
            merchant_reference="YP261102POSTVERIFY",
            amount=self.order.total,
            currency="ETB",
            status=Payment.Status.PENDING,
        )

        mock_verify.return_value = {
            "status": "success",
            "data": {
                "status": "SUCCESS",
                "amount": payment.amount_in_cents,
                "currency": "ETB",
            },
        }

        # Verify POST works as well as GET
        res = self.client.post(f"/api/payments/{payment.id}/verify/")
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertEqual(res.data["data"]["status"], "SUCCESS")

    @patch("project_apps.payments.services.chapa.ChapaService.verify_payment")
    def test_payment_by_reference_chapa_reference_fallback(self, mock_verify):
        payment = Payment.objects.create(
            user=self.user,
            order=self.order,
            merchant_reference="YP261102FALLBACK",
            chapa_reference="CHAPA_REF_FALLBACK_999",
            amount=self.order.total,
            currency="ETB",
            status=Payment.Status.PENDING,
        )

        mock_verify.return_value = {
            "status": "success",
            "data": {
                "status": "SUCCESS",
                "amount": payment.amount_in_cents,
                "currency": "ETB",
            },
        }

        # Query using chapa_reference instead of merchant_reference
        res = self.client.get(f"/api/payments/by-reference/CHAPA_REF_FALLBACK_999/")
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertEqual(res.data["data"]["status"], "SUCCESS")


class CheckoutCORSPreflightTests(TestCase):
    def test_cors_preflight_allows_idempotency_key_header_for_checkout(self):
        from django.test import override_settings

        origin = "https://yoshopecommerce.vercel.app"
        with override_settings(CORS_ALLOWED_ORIGINS=[origin], ALLOWED_HOSTS=["testserver"]):
            res = self.client.options(
                "/api/checkout/",
                HTTP_ORIGIN=origin,
                HTTP_ACCESS_CONTROL_REQUEST_METHOD="POST",
                HTTP_ACCESS_CONTROL_REQUEST_HEADERS="content-type, idempotency-key",
            )

        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertEqual(res.headers.get("Access-Control-Allow-Origin"), origin)
        allowed_headers = {
            h.strip().lower()
            for h in (res.headers.get("Access-Control-Allow-Headers") or "").split(",")
            if h.strip()
        }
        self.assertIn("idempotency-key", allowed_headers)
