from datetime import timedelta
from decimal import Decimal

from django.contrib.auth import get_user_model
from django.core.exceptions import ValidationError
from django.test import TestCase
from django.utils import timezone
from rest_framework import status
from rest_framework.test import APITestCase

from project_apps.cart.services import add_item, get_or_create_cart
from project_apps.deals.models import Deal, DealItem
from project_apps.deals.pricing import resolve_variant_price
from project_apps.orders.models import Order, OrderItem
from project_apps.orders.services import cancel_order, checkout_cart
from project_apps.products.models import Category, Product, ProductVariant

User = get_user_model()


class DealsPricingAndLifecycleTests(TestCase):
    def setUp(self):
        self.user = User.objects.create_user(
            email="shopper@example.com",
            full_name="Shopper One",
            password="StrongPassword123!",
        )
        self.category = Category.objects.create(name="Electronics", slug="electronics")
        self.product = Product.objects.create(
            name="Flagship Smartphone",
            slug="flagship-smartphone",
            category=self.category,
            is_active=True,
        )
        # Variant with regular price 25,000 ETB and ordinary discount 22,000 ETB
        self.now = timezone.now()
        self.variant = ProductVariant.objects.create(
            product=self.product,
            sku="PHONE-001",
            price=Decimal("25000.00"),
            discount_price=Decimal("22000.00"),
            discount_start=self.now - timedelta(days=1),
            discount_end=self.now + timedelta(days=5),
            stock=50,
            is_active=True,
        )

    def test_regular_price_when_no_discounts_or_deals(self):
        v = ProductVariant.objects.create(
            product=self.product,
            sku="PHONE-PLAIN",
            price=Decimal("15000.00"),
            stock=10,
            is_active=True,
        )
        res = resolve_variant_price(v)
        self.assertEqual(res.final_price, Decimal("15000.00"))
        self.assertEqual(res.applied_promotion, "regular")

    def test_existing_variant_discount_applies_when_no_deal(self):
        res = resolve_variant_price(self.variant, now=self.now)
        self.assertEqual(res.final_price, Decimal("22000.00"))
        self.assertEqual(res.applied_promotion, "variant_discount")
        self.assertAlmostEqual(float(res.discount_percentage), 12.0, places=1)

    def test_deal_sale_overrides_existing_variant_discount_example_a(self):
        # Example A from prompt:
        # Regular: 25,000; Variant discount: 22,000; Deal: 18,000 -> Customer pays 18,000
        deal = Deal.objects.create(
            name="Black Friday Tech Sale",
            start_date=self.now - timedelta(hours=2),
            end_date=self.now + timedelta(hours=24),
            status=Deal.DealStatus.ACTIVE,
        )
        DealItem.objects.create(
            deal=deal,
            variant=self.variant,
            deal_price=Decimal("18000.00"),
            quantity_limit=10,
        )

        res = resolve_variant_price(self.variant, now=self.now)
        self.assertEqual(res.final_price, Decimal("18000.00"))
        self.assertEqual(res.applied_promotion, "deal")
        self.assertEqual(res.deal_id, deal.id)
        self.assertEqual(res.regular_price, Decimal("25000.00"))
        self.assertEqual(res.existing_variant_discount_price, Decimal("22000.00"))

    def test_deal_sale_overrides_cheaper_variant_discount_example_b(self):
        # Example B from prompt:
        # Regular: 25,000; Variant discount: 17,000; Deal: 20,000 -> Customer pays 20,000 (No lowest price wins!)
        self.variant.discount_price = Decimal("17000.00")
        self.variant.save()

        deal = Deal.objects.create(
            name="Curated Campaign",
            start_date=self.now - timedelta(hours=1),
            end_date=self.now + timedelta(hours=5),
            status=Deal.DealStatus.ACTIVE,
        )
        DealItem.objects.create(
            deal=deal,
            variant=self.variant,
            deal_price=Decimal("20000.00"),
        )

        res = resolve_variant_price(self.variant, now=self.now)
        self.assertEqual(res.final_price, Decimal("20000.00"))
        self.assertEqual(res.applied_promotion, "deal")

    def test_expired_deal_falls_back_to_variant_discount_example_c(self):
        # Example C from prompt:
        # Regular: 25,000; Variant discount: 22,000; Deal expired -> Customer pays 22,000
        deal = Deal.objects.create(
            name="Expired Flash Sale",
            start_date=self.now - timedelta(days=3),
            end_date=self.now - timedelta(days=1),
            status=Deal.DealStatus.ACTIVE,
        )
        DealItem.objects.create(
            deal=deal,
            variant=self.variant,
            deal_price=Decimal("18000.00"),
        )

        res = resolve_variant_price(self.variant, now=self.now)
        self.assertEqual(res.final_price, Decimal("22000.00"))
        self.assertEqual(res.applied_promotion, "variant_discount")

    def test_cancelled_deal_falls_back_to_variant_discount(self):
        deal = Deal.objects.create(
            name="Cancelled Flash Sale",
            start_date=self.now - timedelta(hours=2),
            end_date=self.now + timedelta(hours=24),
            status=Deal.DealStatus.CANCELLED,
        )
        DealItem.objects.create(
            deal=deal,
            variant=self.variant,
            deal_price=Decimal("18000.00"),
        )

        res = resolve_variant_price(self.variant, now=self.now)
        self.assertEqual(res.final_price, Decimal("22000.00"))
        self.assertEqual(res.applied_promotion, "variant_discount")

    def test_deal_quota_exhausted_falls_back(self):
        deal = Deal.objects.create(
            name="Limited Units",
            start_date=self.now - timedelta(hours=2),
            end_date=self.now + timedelta(hours=24),
            status=Deal.DealStatus.ACTIVE,
        )
        di = DealItem.objects.create(
            deal=deal,
            variant=self.variant,
            deal_price=Decimal("18000.00"),
            quantity_limit=5,
            quantity_sold=5,
        )
        self.assertTrue(di.is_sold_out)

        # Asking for 1 unit should fall back to variant discount since 0 deal quota remains
        res = resolve_variant_price(self.variant, now=self.now, quantity_needed=1)
        self.assertEqual(res.final_price, Decimal("22000.00"))
        self.assertEqual(res.applied_promotion, "variant_discount")

    def test_deal_validation_price_and_dates(self):
        # End date must be strictly after start date
        invalid_deal = Deal(
            name="Bad Dates",
            start_date=self.now,
            end_date=self.now - timedelta(hours=1),
        )
        with self.assertRaises(ValidationError):
            invalid_deal.clean()

        # Deal price must be lower than variant regular price
        deal = Deal.objects.create(
            name="Valid Deal",
            start_date=self.now,
            end_date=self.now + timedelta(days=2),
        )
        invalid_item = DealItem(
            deal=deal,
            variant=self.variant,
            deal_price=Decimal("26000.00"),  # > 25,000 regular price
        )
        with self.assertRaises(ValidationError):
            invalid_item.clean()

        # Deal price must be greater than zero
        zero_item = DealItem(
            deal=deal,
            variant=self.variant,
            deal_price=Decimal("0.00"),
        )
        with self.assertRaises(ValidationError):
            zero_item.clean()

    def test_overlapping_active_campaigns_prevented_for_same_variant(self):
        deal1 = Deal.objects.create(
            name="Campaign 1",
            start_date=self.now,
            end_date=self.now + timedelta(days=3),
            status=Deal.DealStatus.ACTIVE,
        )
        DealItem.objects.create(
            deal=deal1,
            variant=self.variant,
            deal_price=Decimal("19000.00"),
        )

        deal2 = Deal.objects.create(
            name="Campaign 2",
            start_date=self.now + timedelta(days=1),
            end_date=self.now + timedelta(days=4),
            status=Deal.DealStatus.SCHEDULED,
        )
        competing_item = DealItem(
            deal=deal2,
            variant=self.variant,
            deal_price=Decimal("18000.00"),
        )
        with self.assertRaises(ValidationError):
            competing_item.clean()


class DealsCheckoutAndOrderLifecycleTests(TestCase):
    def setUp(self):
        self.user = User.objects.create_user(
            email="buyer@example.com",
            full_name="Buyer Test",
            password="StrongPassword123!",
        )
        self.category = Category.objects.create(name="Shoes", slug="shoes")
        self.product = Product.objects.create(
            name="Sneakers Pro",
            slug="sneakers-pro",
            category=self.category,
            is_active=True,
        )
        self.now = timezone.now()
        self.variant = ProductVariant.objects.create(
            product=self.product,
            sku="SNK-01",
            price=Decimal("1000.00"),
            discount_price=Decimal("900.00"),
            discount_start=self.now - timedelta(days=1),
            discount_end=self.now + timedelta(days=5),
            stock=20,
            is_active=True,
        )
        self.deal = Deal.objects.create(
            name="Weekend Flash Sale",
            start_date=self.now - timedelta(hours=2),
            end_date=self.now + timedelta(days=2),
            status=Deal.DealStatus.ACTIVE,
        )
        self.deal_item = DealItem.objects.create(
            deal=self.deal,
            variant=self.variant,
            deal_price=Decimal("750.00"),
            quantity_limit=5,
        )
        self.shipping_address = {
            "full_name": "Buyer Test",
            "line1": "Bole Subcity",
            "city": "Addis Ababa",
            "postal_code": "1000",
            "country": "Ethiopia",
        }

    def test_checkout_applies_deal_price_and_increments_quantity_sold(self):
        # Customer adds 2 units to cart
        add_item(self.user, self.variant.id, 2)
        cart = get_or_create_cart(self.user)

        order = checkout_cart(
            user=self.user,
            shipping_address=self.shipping_address,
            idempotency_key="deal-checkout-key-001",
            cart_id=cart.id,
        )

        self.assertEqual(order.subtotal, Decimal("1500.00"))  # 750 * 2
        order_item = order.items.first()
        self.assertEqual(order_item.unit_price, Decimal("750.00"))
        self.assertEqual(order_item.original_price, Decimal("1000.00"))
        self.assertEqual(order_item.applied_promotion, "deal")
        self.assertEqual(order_item.deal_id, self.deal.id)

        # Check deal item quantity sold was incremented
        self.deal_item.refresh_from_db()
        self.assertEqual(self.deal_item.quantity_sold, 2)
        self.assertEqual(self.deal_item.remaining_quantity, 3)

        # Check stock was decremented
        self.variant.refresh_from_db()
        self.assertEqual(self.variant.stock, 18)

    def test_order_cancellation_restores_deal_quota_and_inventory(self):
        add_item(self.user, self.variant.id, 2)
        cart = get_or_create_cart(self.user)

        order = checkout_cart(
            user=self.user,
            shipping_address=self.shipping_address,
            idempotency_key="deal-checkout-key-002",
            cart_id=cart.id,
        )
        self.deal_item.refresh_from_db()
        self.assertEqual(self.deal_item.quantity_sold, 2)

        # Cancel order
        cancel_order(order_id=order.id, user=self.user, reason="Customer request")

        self.deal_item.refresh_from_db()
        self.assertEqual(self.deal_item.quantity_sold, 0)
        self.assertEqual(self.deal_item.remaining_quantity, 5)

        self.variant.refresh_from_db()
        self.assertEqual(self.variant.stock, 20)


class DealsAPITests(APITestCase):
    def setUp(self):
        self.admin = User.objects.create_user(
            email="admin@example.com",
            full_name="Admin Super",
            password="AdminPassword123!",
            is_staff=True,
        )
        self.customer = User.objects.create_user(
            email="customer@example.com",
            full_name="Customer One",
            password="CustomerPassword123!",
        )
        self.category = Category.objects.create(name="Watches", slug="watches")
        self.product = Product.objects.create(
            name="Smart Watch X",
            slug="smart-watch-x",
            category=self.category,
            is_active=True,
        )
        self.now = timezone.now()
        self.variant = ProductVariant.objects.create(
            product=self.product,
            sku="WATCH-01",
            price=Decimal("5000.00"),
            stock=15,
            is_active=True,
        )

        self.active_deal = Deal.objects.create(
            name="Mega Deal Days",
            description="Massive discounts",
            start_date=self.now - timedelta(hours=1),
            end_date=self.now + timedelta(days=3),
            status=Deal.DealStatus.ACTIVE,
            is_featured=True,
        )
        self.deal_item = DealItem.objects.create(
            deal=self.active_deal,
            variant=self.variant,
            deal_price=Decimal("3500.00"),
            quantity_limit=10,
        )

        self.draft_deal = Deal.objects.create(
            name="Upcoming Draft Sale",
            start_date=self.now + timedelta(days=5),
            end_date=self.now + timedelta(days=10),
            status=Deal.DealStatus.DRAFT,
        )

    def test_public_deal_list_excludes_draft_and_cancelled(self):
        res = self.client.get("/api/deals/")
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        results = res.json().get("results", res.json())
        deal_ids = [d["id"] for d in results]
        self.assertIn(self.active_deal.id, deal_ids)
        self.assertNotIn(self.draft_deal.id, deal_ids)

    def test_public_featured_deals(self):
        res = self.client.get("/api/deals/featured/")
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        results = res.json().get("results", res.json())
        self.assertTrue(len(results) >= 1)
        self.assertEqual(results[0]["id"], self.active_deal.id)

    def test_public_deal_detail(self):
        res = self.client.get(f"/api/deals/{self.active_deal.id}/")
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        data = res.json()
        self.assertEqual(data["name"], "Mega Deal Days")
        self.assertEqual(len(data["items"]), 1)
        self.assertEqual(Decimal(str(data["items"][0]["deal_price"])), Decimal("3500.00"))

    def test_admin_endpoints_require_staff(self):
        # Anonymous
        res = self.client.get("/api/admin/deals/")
        self.assertIn(res.status_code, [status.HTTP_401_UNAUTHORIZED, status.HTTP_403_FORBIDDEN])

        # Regular customer
        self.client.force_authenticate(user=self.customer)
        res = self.client.get("/api/admin/deals/")
        self.assertEqual(res.status_code, status.HTTP_403_FORBIDDEN)

        # Admin user
        self.client.force_authenticate(user=self.admin)
        res = self.client.get("/api/admin/deals/")
        self.assertEqual(res.status_code, status.HTTP_200_OK)

    def test_admin_create_deal(self):
        self.client.force_authenticate(user=self.admin)
        payload = {
            "name": "Admin Flash Sale",
            "description": "Exclusive campaign",
            "start_date": (self.now + timedelta(days=1)).isoformat(),
            "end_date": (self.now + timedelta(days=4)).isoformat(),
            "status": "SCHEDULED",
            "is_featured": True,
        }
        res = self.client.post("/api/admin/deals/", payload, format="json")
        self.assertEqual(res.status_code, status.HTTP_201_CREATED)
        data = res.json()
        self.assertEqual(data["name"], "Admin Flash Sale")

    def test_admin_cancel_deal(self):
        self.client.force_authenticate(user=self.admin)
        res = self.client.post(f"/api/admin/deals/{self.active_deal.id}/cancel/")
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.active_deal.refresh_from_db()
        self.assertEqual(self.active_deal.status, Deal.DealStatus.CANCELLED)

    def test_admin_add_variant_to_deal(self):
        self.client.force_authenticate(user=self.admin)
        v2 = ProductVariant.objects.create(
            product=self.product,
            sku="WATCH-02",
            price=Decimal("6000.00"),
            stock=8,
            is_active=True,
        )
        payload = {
            "variant_id": v2.id,
            "deal_price": "4500.00",
            "quantity_limit": 5,
        }
        res = self.client.post(f"/api/admin/deals/{self.active_deal.id}/items/", payload, format="json")
        self.assertEqual(res.status_code, status.HTTP_201_CREATED)
        self.assertEqual(DealItem.objects.filter(deal=self.active_deal, variant=v2).count(), 1)

    def test_public_deal_search_matches_campaign_product_category_and_sku_without_duplicates(self):
        # Add 5 more products to active_deal so a targeted product search beyond index 4 is verified
        extra_products = []
        for idx in range(5):
            p = Product.objects.create(
                name=f"Leather Band {idx}",
                slug=f"leather-band-{idx}",
                category=self.category,
                is_active=True,
            )
            v = ProductVariant.objects.create(
                product=p,
                sku=f"BAND-0{idx}",
                price=Decimal("2000.00"),
                stock=10,
                is_active=True,
            )
            DealItem.objects.create(deal=self.active_deal, variant=v, deal_price=Decimal("1500.00"))
            extra_products.append((p, v))

        target_prod = Product.objects.create(
            name="Chronograph Elite Pro",
            slug="chronograph-elite-pro",
            category=self.category,
            is_active=True,
        )
        target_var = ProductVariant.objects.create(
            product=target_prod,
            sku="CHRONO-999",
            price=Decimal("12000.00"),
            stock=10,
            is_active=True,
        )
        DealItem.objects.create(deal=self.active_deal, variant=target_var, deal_price=Decimal("9000.00"))

        # Search by product name beyond slice index 4
        res_prod = self.client.get("/api/deals/?search=Chronograph")
        self.assertEqual(res_prod.status_code, status.HTTP_200_OK)
        results = res_prod.json()["results"]
        self.assertEqual(len(results), 1)
        self.assertEqual(results[0]["id"], self.active_deal.id)
        item_skus = [it["variant"]["sku"] for it in results[0]["sample_items"]]
        self.assertEqual(item_skus, ["CHRONO-999"])

        # Search by SKU
        res_sku = self.client.get("/api/deals/?search=watch-01")
        self.assertEqual(res_sku.status_code, status.HTTP_200_OK)
        sku_results = res_sku.json()["results"]
        self.assertEqual(len(sku_results), 1)
        self.assertEqual([it["variant"]["sku"] for it in sku_results[0]["sample_items"]], ["WATCH-01"])

        # Search by category matching multiple items returns deal once without duplicates
        res_cat = self.client.get("/api/deals/?search=Watches")
        self.assertEqual(res_cat.status_code, status.HTTP_200_OK)
        cat_results = res_cat.json()["results"]
        self.assertEqual(len(cat_results), 1)
        self.assertEqual(len(cat_results[0]["sample_items"]), 7)

        # Search by campaign name returns campaign
        res_name = self.client.get("/api/deals/?search=Mega Deal")
        self.assertEqual(res_name.status_code, status.HTTP_200_OK)
        self.assertEqual(len(res_name.json()["results"]), 1)


class SeedDealsCommandTests(TestCase):
    def test_add_months_clamps_month_end_safely(self):
        from datetime import datetime, timezone as dt_timezone
        from project_apps.deals.management.commands.seed_deals import add_months

        dec_end = datetime(2026, 12, 31, 10, 0, tzinfo=dt_timezone.utc)
        self.assertEqual(add_months(dec_end, 6), datetime(2027, 6, 30, 10, 0, tzinfo=dt_timezone.utc))

        dec_mid = datetime(2026, 12, 12, 6, 0, tzinfo=dt_timezone.utc)
        self.assertEqual(add_months(dec_mid, 6), datetime(2027, 6, 12, 6, 0, tzinfo=dt_timezone.utc))

    def test_seed_deals_creates_six_month_deals_and_refreshes_variant_discounts(self):
        from django.core.management import call_command

        cat = Category.objects.create(name="Coffee Gear", slug="coffee-gear")
        p1 = Product.objects.create(name="Royal Habesha Kemis", slug="royal-habesha-kemis", category=cat, is_active=True)
        v1 = ProductVariant.objects.create(
            product=p1,
            sku="TST-KEMIS-1",
            price=Decimal("10000.00"),
            discount_price=Decimal("8500.00"),
            discount_start=timezone.now() - timedelta(days=30),
            discount_end=timezone.now() - timedelta(days=2),
            stock=20,
            is_active=True,
        )
        p2 = Product.objects.create(name="Samsung Galaxy A55", slug="samsung-a55", category=cat, is_active=True)
        v2 = ProductVariant.objects.create(
            product=p2,
            sku="TST-A55-1",
            price=Decimal("40000.00"),
            stock=15,
            is_active=True,
        )

        call_command("seed_deals", months=6)

        v1.refresh_from_db()
        self.assertIsNotNone(v1.discount_end)
        self.assertGreater(v1.discount_end - timezone.now(), timedelta(days=175))

        deal1 = Deal.objects.get(name="Ethiopian Holiday & Meskel Mega Sale")
        self.assertTrue(deal1.is_currently_active())
        self.assertGreater(deal1.end_date - timezone.now(), timedelta(days=175))
        self.assertTrue(deal1.items.filter(variant=v1).exists())

        upcoming = Deal.objects.get(name="Upcoming Holiday Super Savings Sneak Peek")
        self.assertEqual(upcoming.status, Deal.DealStatus.SCHEDULED)
        self.assertGreater(upcoming.end_date - upcoming.start_date, timedelta(days=175))
        self.assertTrue(upcoming.items.filter(variant=v2).exists())

