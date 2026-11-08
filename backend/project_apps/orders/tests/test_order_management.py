"""
Tests for Order History & Management features:
- Archiving & Restoring Orders
- Reordering functionality
- PDF Invoice generation and secure access
- Order Return Requests
- Order Summary Statistics
- List search, filters, and sorting
"""

from decimal import Decimal
from django.contrib.auth import get_user_model
from django.test import TestCase
from rest_framework import status
from rest_framework.test import APIClient

from project_apps.cart.services import get_cart_or_none
from project_apps.orders.invoice import generate_order_invoice_pdf
from project_apps.orders.models import Order, OrderItem, OrderReturnRequest
from project_apps.orders.services import (
    archive_order,
    cancel_order,
    reorder_items,
    request_order_return,
    restore_order,
)
from project_apps.products.models import Category, Product, ProductVariant

User = get_user_model()


class OrderManagementTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.user = User.objects.create_user(
            email="shopper@example.com",
            full_name="Abebe Bikila",
            password="StrongPassword123!",
        )
        self.other_user = User.objects.create_user(
            email="other@example.com",
            full_name="Almaz Ayana",
            password="StrongPassword123!",
        )

        self.category = Category.objects.create(name="Apparel", slug="apparel")
        self.product = Product.objects.create(
            name="Habesha Kemis",
            slug="habesha-kemis",
            category=self.category,
            is_active=True,
        )
        self.variant = ProductVariant.objects.create(
            product=self.product,
            sku="KEMIS-M-WHT",
            price=Decimal("150.00"),
            stock=10,
            is_active=True,
        )

        self.order = Order.objects.create(
            order_number="ORD-TEST-0001",
            user=self.user,
            status=Order.Status.CONFIRMED,
            payment_status=Order.PaymentStatus.PAID,
            fulfillment_status=Order.FulfillmentStatus.UNFULFILLED,
            subtotal=Decimal("300.00"),
            shipping_fee=Decimal("15.00"),
            discount_amount=Decimal("0.00"),
            tax_amount=Decimal("0.00"),
            total=Decimal("315.00"),
            shipping_address={
                "full_name": "Abebe Bikila",
                "line1": "Bole Road",
                "city": "Addis Ababa",
                "postal_code": "1000",
                "country": "Ethiopia",
                "phone": "+251911000000",
            },
        )
        self.order_item = OrderItem.objects.create(
            order=self.order,
            variant=self.variant,
            product_name="Habesha Kemis",
            sku="KEMIS-M-WHT",
            unit_price=Decimal("150.00"),
            quantity=2,
            line_total=Decimal("300.00"),
        )

    # -------------------------------------------------------------------------
    # 1. Archive & Restore
    # -------------------------------------------------------------------------
    def test_customer_can_archive_and_restore_own_order(self):
        self.client.force_authenticate(user=self.user)

        # Archive
        res = self.client.post(f"/api/orders/{self.order.pk}/archive/")
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.order.refresh_from_db()
        self.assertTrue(self.order.is_archived)
        self.assertIsNotNone(self.order.archived_at)

        # Default list excludes archived
        list_res = self.client.get("/api/orders/")
        self.assertEqual(list_res.status_code, status.HTTP_200_OK)
        self.assertEqual(len(list_res.json()), 0)

        # Archived tab returns it
        archived_res = self.client.get("/api/orders/?archived=true")
        self.assertEqual(archived_res.status_code, status.HTTP_200_OK)
        self.assertEqual(len(archived_res.json()), 1)
        self.assertEqual(archived_res.json()[0]["id"], str(self.order.pk))

        # Restore
        restore_res = self.client.post(f"/api/orders/{self.order.pk}/restore/")
        self.assertEqual(restore_res.status_code, status.HTTP_200_OK)
        self.order.refresh_from_db()
        self.assertFalse(self.order.is_archived)
        self.assertIsNone(self.order.archived_at)

        # Active list shows it again
        list_again = self.client.get("/api/orders/")
        self.assertEqual(len(list_again.json()), 1)

    def test_other_customer_cannot_archive_someone_elses_order(self):
        self.client.force_authenticate(user=self.other_user)
        res = self.client.post(f"/api/orders/{self.order.pk}/archive/")
        self.assertEqual(res.status_code, status.HTTP_404_NOT_FOUND)
        self.order.refresh_from_db()
        self.assertFalse(self.order.is_archived)

    # -------------------------------------------------------------------------
    # 2. PDF Invoice Generation
    # -------------------------------------------------------------------------
    def test_pdf_invoice_generation_content(self):
        pdf_bytes = generate_order_invoice_pdf(self.order)
        self.assertIsInstance(pdf_bytes, bytes)
        self.assertTrue(len(pdf_bytes) > 500)
        self.assertTrue(pdf_bytes.startswith(b"%PDF"))
        self.order.refresh_from_db()
        self.assertTrue(self.order.invoice_number.startswith("INV-"))

    def test_customer_can_download_own_invoice(self):
        self.client.force_authenticate(user=self.user)
        res = self.client.get(f"/api/orders/{self.order.pk}/invoice/")
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertEqual(res["Content-Type"], "application/pdf")
        self.assertIn("attachment; filename=", res["Content-Disposition"])

    def test_unauthorized_customer_cannot_download_other_invoice(self):
        self.client.force_authenticate(user=self.other_user)
        res = self.client.get(f"/api/orders/{self.order.pk}/invoice/")
        self.assertEqual(res.status_code, status.HTTP_404_NOT_FOUND)

    # -------------------------------------------------------------------------
    # 3. Reorder Functionality
    # -------------------------------------------------------------------------
    def test_reorder_adds_available_items_to_cart(self):
        self.client.force_authenticate(user=self.user)
        res = self.client.post(f"/api/orders/{self.order.pk}/reorder/")
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        data = res.json()
        self.assertEqual(len(data["added_items"]), 1)
        self.assertEqual(data["added_items"][0]["variant_id"], self.variant.pk)
        self.assertEqual(data["added_items"][0]["quantity"], 2)

        # Cart now has the items
        cart = get_cart_or_none(self.user)
        self.assertIsNotNone(cart)
        self.assertEqual(cart.items.first().quantity, 2)

    def test_reorder_handles_out_of_stock_gracefully(self):
        # Set stock to 0
        self.variant.stock = 0
        self.variant.save()

        self.client.force_authenticate(user=self.user)
        res = self.client.post(f"/api/orders/{self.order.pk}/reorder/")
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        data = res.json()
        self.assertEqual(len(data["added_items"]), 0)
        self.assertEqual(len(data["unavailable_items"]), 1)
        self.assertIn("out of stock", data["unavailable_items"][0]["reason"].lower())

    # -------------------------------------------------------------------------
    # 4. Returns and Refunds
    # -------------------------------------------------------------------------
    def test_cannot_return_undelivered_order(self):
        self.client.force_authenticate(user=self.user)
        res = self.client.post(
            f"/api/orders/{self.order.pk}/return/",
            {"reason": "defective", "details": "Fabric tear on sleeve"},
        )
        self.assertEqual(res.status_code, status.HTTP_400_BAD_REQUEST)

    def test_can_request_return_for_delivered_order(self):
        # Mark as delivered
        self.order.fulfillment_status = Order.FulfillmentStatus.DELIVERED
        self.order.status = Order.Status.COMPLETED
        self.order.save()

        self.client.force_authenticate(user=self.user)
        res = self.client.post(
            f"/api/orders/{self.order.pk}/return/",
            {"reason": "defective", "details": "Fabric tear on sleeve"},
        )
        self.assertEqual(res.status_code, status.HTTP_201_CREATED)
        data = res.json()
        self.assertEqual(data["reason"], "defective")
        self.assertEqual(data["status"], "PENDING")

        # Order detail now exposes return requests
        detail_res = self.client.get(f"/api/orders/{self.order.pk}/")
        self.assertEqual(detail_res.status_code, status.HTTP_200_OK)
        self.assertEqual(len(detail_res.json()["return_requests"]), 1)

    # -------------------------------------------------------------------------
    # 5. Summary Statistics
    # -------------------------------------------------------------------------
    def test_order_summary_stats(self):
        self.client.force_authenticate(user=self.user)
        res = self.client.get("/api/orders/summary/")
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        data = res.json()
        self.assertEqual(data["total_orders"], 1)
        self.assertEqual(data["pending_orders"], 0)
        self.assertEqual(data["archived_orders"], 0)

    # -------------------------------------------------------------------------
    # 6. Search, Filter, Sort
    # -------------------------------------------------------------------------
    def test_search_orders_by_number_and_sku(self):
        self.client.force_authenticate(user=self.user)

        # Search by order number
        res1 = self.client.get("/api/orders/?search=ORD-TEST")
        self.assertEqual(len(res1.json()), 1)

        # Search by SKU
        res2 = self.client.get("/api/orders/?search=KEMIS-M")
        self.assertEqual(len(res2.json()), 1)

        # Search non-existent
        res3 = self.client.get("/api/orders/?search=NONEXISTENT")
        self.assertEqual(len(res3.json()), 0)
