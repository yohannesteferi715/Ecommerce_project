"""
Tests for the seed_products management command.

Run with:
    python manage.py test project_apps.products.tests
    # or, from the backend directory:
    python manage.py test project_apps.products
"""

from io import StringIO

from django.contrib.auth import get_user_model
from django.core.management import call_command
from django.test import TestCase
from rest_framework.test import APIClient

User = get_user_model()

from project_apps.products.models import (
    Attribute,
    AttributeValue,
    Category,
    Product,
    ProductReview,
    ReviewVote,
    ProductVariant,
    ProductVariantAttribute,
    Tag,
    HeroBanner,
)
from project_apps.products.management.commands.seed_products import (
    ATTRIBUTES,
    CATEGORIES,
    PRODUCTS,
    TAGS,
)


def _run_seed(**kwargs) -> tuple[str, str]:
    """Call seed_products and return (stdout, stderr) as strings."""
    out, err = StringIO(), StringIO()
    call_command("seed_products", stdout=out, stderr=err, **kwargs)
    return out.getvalue(), err.getvalue()


class SeedInitialRunTest(TestCase):
    """Verify that a fresh run creates the expected number of records."""

    @classmethod
    def setUpClass(cls):
        super().setUpClass()
        cls.stdout, cls.stderr = _run_seed(verbosity=0)

    # --- Categories --------------------------------------------------------

    def test_all_categories_created(self):
        self.assertEqual(Category.objects.count(), len(CATEGORIES))

    def test_top_level_categories_have_no_parent(self):
        top_level_names = [name for name, parent, *_ in CATEGORIES if parent is None]
        qs = Category.objects.filter(parent__isnull=True)
        self.assertEqual(qs.count(), len(top_level_names))

    def test_child_categories_have_correct_parent(self):
        child_entries = [(name, parent) for name, parent, *_ in CATEGORIES if parent]
        for child_name, parent_name in child_entries:
            child = Category.objects.get(name=child_name)
            self.assertIsNotNone(child.parent, f"'{child_name}' should have a parent")
            self.assertEqual(
                child.parent.name, parent_name,
                f"'{child_name}' parent should be '{parent_name}'"
            )

    def test_category_slugs_are_populated(self):
        for cat in Category.objects.all():
            self.assertTrue(cat.slug, f"Category '{cat.name}' has an empty slug")

    def test_categories_are_active_by_default(self):
        self.assertEqual(
            Category.objects.filter(is_active=True).count(),
            len(CATEGORIES),
        )

    # --- Tags --------------------------------------------------------------

    def test_all_tags_created(self):
        self.assertEqual(Tag.objects.count(), len(TAGS))

    def test_tag_slugs_match_definitions(self):
        for name, slug in TAGS:
            self.assertTrue(
                Tag.objects.filter(slug=slug).exists(),
                f"Tag with slug '{slug}' not found",
            )

    # --- Attributes --------------------------------------------------------

    def test_all_attributes_created(self):
        self.assertEqual(Attribute.objects.count(), len(ATTRIBUTES))

    def test_attribute_values_count(self):
        expected_total = sum(len(vals) for _, vals in ATTRIBUTES)
        self.assertEqual(AttributeValue.objects.count(), expected_total)

    def test_attribute_values_linked_to_correct_attribute(self):
        for attr_name, values in ATTRIBUTES:
            attr = Attribute.objects.get(name=attr_name)
            self.assertEqual(
                attr.values.count(),
                len(values),
                f"Attribute '{attr_name}' should have {len(values)} values",
            )

    def test_unique_together_constraint_satisfied(self):
        """No (attribute, value) pair should appear twice."""
        from django.db import connection
        with connection.cursor() as cursor:
            cursor.execute(
                "SELECT attribute_id, value, COUNT(*) as cnt "
                "FROM products_attributevalue "
                "GROUP BY attribute_id, value "
                "HAVING COUNT(*) > 1"
            )
            duplicates = cursor.fetchall()
        self.assertEqual(duplicates, [], f"Duplicate AttributeValues found: {duplicates}")

    # --- Products ----------------------------------------------------------

    def test_all_products_created(self):
        self.assertEqual(Product.objects.count(), len(PRODUCTS))

    def test_products_are_active(self):
        self.assertEqual(
            Product.objects.filter(is_active=True).count(),
            len(PRODUCTS),
        )

    def test_product_slugs_are_populated(self):
        for product in Product.objects.all():
            self.assertTrue(product.slug, f"Product '{product.name}' has an empty slug")

    def test_product_slug_uniqueness(self):
        slugs = list(Product.objects.values_list("slug", flat=True))
        self.assertEqual(len(slugs), len(set(slugs)), "Duplicate product slugs detected")

    def test_products_have_categories(self):
        for product in Product.objects.all():
            self.assertIsNotNone(
                product.category,
                f"Product '{product.name}' has no category",
            )

    def test_products_have_tags(self):
        for data in PRODUCTS:
            if data.get("tags"):
                product = Product.objects.get(name=data["name"])
                self.assertGreater(
                    product.tags.count(), 0,
                    f"Product '{data['name']}' should have at least one tag",
                )

    # --- Variants ----------------------------------------------------------

    def test_variants_created(self):
        expected = sum(len(d["variants"]) for d in PRODUCTS)
        self.assertEqual(ProductVariant.objects.count(), expected)

    def test_variant_skus_are_unique(self):
        skus = list(ProductVariant.objects.values_list("sku", flat=True))
        self.assertEqual(len(skus), len(set(skus)), "Duplicate variant SKUs detected")

    def test_variant_prices_are_positive(self):
        from decimal import Decimal
        zero = Decimal("0.00")
        for v in ProductVariant.objects.all():
            self.assertGreater(v.price, zero, f"Variant {v.sku} has non-positive price")

    def test_variants_linked_to_correct_product(self):
        for data in PRODUCTS:
            product = Product.objects.get(name=data["name"])
            expected_skus = {v["sku"] for v in data["variants"]}
            actual_skus   = set(product.variants.values_list("sku", flat=True))
            self.assertEqual(
                actual_skus, expected_skus,
                f"Variant SKUs mismatch for product '{data['name']}'",
            )

    # --- Variant Attributes ------------------------------------------------

    def test_variant_attributes_created(self):
        expected = sum(
            len(v.get("attributes", []))
            for d in PRODUCTS
            for v in d["variants"]
        )
        self.assertEqual(ProductVariantAttribute.objects.count(), expected)

    def test_variant_attribute_uniqueness(self):
        """No (variant, attribute, value) triple should appear twice."""
        from django.db import connection
        with connection.cursor() as cursor:
            cursor.execute(
                "SELECT variant_id, attribute_id, value_id, COUNT(*) as cnt "
                "FROM products_productvariantattribute "
                "GROUP BY variant_id, attribute_id, value_id "
                "HAVING COUNT(*) > 1"
            )
            duplicates = cursor.fetchall()
        self.assertEqual(duplicates, [], f"Duplicate ProductVariantAttributes: {duplicates}")

    def test_variant_attribute_values_belong_to_correct_attribute(self):
        """Each ProductVariantAttribute.value must belong to the same attribute."""
        for pva in ProductVariantAttribute.objects.select_related("attribute", "value"):
            self.assertEqual(
                pva.value.attribute_id,
                pva.attribute_id,
                f"PVA pk={pva.pk}: value '{pva.value.value}' does not belong "
                f"to attribute '{pva.attribute.name}'",
            )

    # --- Discount window ---------------------------------------------------

    def test_discounted_variants_have_date_window(self):
        discounted = ProductVariant.objects.filter(discount_price__isnull=False)
        self.assertGreater(discounted.count(), 0, "Expected at least one discounted variant")
        for v in discounted:
            self.assertIsNotNone(v.discount_start, f"Variant {v.sku} missing discount_start")
            self.assertIsNotNone(v.discount_end,   f"Variant {v.sku} missing discount_end")
            self.assertLess(
                v.discount_start, v.discount_end,
                f"Variant {v.sku}: discount_start must be before discount_end",
            )

    def test_non_discounted_variants_have_no_date_window(self):
        non_discounted = ProductVariant.objects.filter(discount_price__isnull=True)
        for v in non_discounted:
            self.assertIsNone(v.discount_start, f"Variant {v.sku} should have no discount_start")
            self.assertIsNone(v.discount_end,   f"Variant {v.sku} should have no discount_end")


class SeedIdempotencyTest(TestCase):
    """Verify that running seed_products twice produces no duplicates."""

    def test_double_run_no_duplicates(self):
        _run_seed(verbosity=0)
        _run_seed(verbosity=0)

        self.assertEqual(Category.objects.count(),      len(CATEGORIES))
        self.assertEqual(Tag.objects.count(),           len(TAGS))
        self.assertEqual(Attribute.objects.count(),     len(ATTRIBUTES))
        self.assertEqual(
            AttributeValue.objects.count(),
            sum(len(v) for _, v in ATTRIBUTES),
        )
        self.assertEqual(Product.objects.count(),       len(PRODUCTS))
        self.assertEqual(
            ProductVariant.objects.count(),
            sum(len(d["variants"]) for d in PRODUCTS),
        )
        self.assertEqual(
            ProductVariantAttribute.objects.count(),
            sum(
                len(v.get("attributes", []))
                for d in PRODUCTS
                for v in d["variants"]
            ),
        )

    def test_triple_run_stable(self):
        for _ in range(3):
            _run_seed(verbosity=0)
        self.assertEqual(Product.objects.count(), len(PRODUCTS))
        self.assertEqual(ProductVariant.objects.count(),
                         sum(len(d["variants"]) for d in PRODUCTS))


class SeedExistingRecordsTest(TestCase):
    """Verify that pre-existing records are handled correctly."""

    def test_pre_existing_category_not_duplicated(self):
        # Create a category with the same slug the seeder would use
        Category.objects.create(
            name="Electronics",
            slug="electronics",
            description="Pre-existing electronics category.",
        )
        _run_seed(verbosity=0)
        self.assertEqual(Category.objects.filter(name="Electronics").count(), 1)

    def test_pre_existing_tag_not_duplicated(self):
        Tag.objects.create(name="Best Seller", slug="best-seller")
        _run_seed(verbosity=0)
        self.assertEqual(Tag.objects.filter(slug="best-seller").count(), 1)

    def test_pre_existing_product_not_duplicated(self):
        # Need category first so the product FK resolves
        _run_seed(verbosity=0)
        _run_seed(verbosity=0)
        self.assertEqual(Product.objects.count(), len(PRODUCTS))


class SeedRelationshipsTest(TestCase):
    """Verify referential integrity across all seeded models."""

    @classmethod
    def setUpClass(cls):
        super().setUpClass()
        _run_seed(verbosity=0)

    def test_child_categories_parent_fk_valid(self):
        for cat in Category.objects.filter(parent__isnull=False):
            # Will raise if parent PK doesn't resolve
            self.assertIsNotNone(Category.objects.get(pk=cat.parent_id))

    def test_all_products_category_fk_valid(self):
        for product in Product.objects.all():
            self.assertIsNotNone(Category.objects.get(pk=product.category_id))

    def test_all_variants_product_fk_valid(self):
        for v in ProductVariant.objects.all():
            self.assertIsNotNone(Product.objects.get(pk=v.product_id))

    def test_all_pva_fks_valid(self):
        for pva in ProductVariantAttribute.objects.all():
            self.assertIsNotNone(ProductVariant.objects.get(pk=pva.variant_id))
            self.assertIsNotNone(Attribute.objects.get(pk=pva.attribute_id))
            self.assertIsNotNone(AttributeValue.objects.get(pk=pva.value_id))

    def test_clothing_products_in_clothing_subtree(self):
        clothing_cat = Category.objects.get(slug="clothing")
        child_ids = set(
            Category.objects.filter(parent=clothing_cat).values_list("id", flat=True)
        )
        child_ids.add(clothing_cat.pk)
        clothing_products = Product.objects.filter(category_id__in=child_ids)
        self.assertGreater(clothing_products.count(), 0)

    def test_electronics_products_in_electronics_subtree(self):
        electronics_cat = Category.objects.get(slug="electronics")
        child_ids = set(
            Category.objects.filter(parent=electronics_cat).values_list("id", flat=True)
        )
        child_ids.add(electronics_cat.pk)
        elec_products = Product.objects.filter(category_id__in=child_ids)
        self.assertGreater(elec_products.count(), 0)


class SeedDryRunTest(TestCase):
    """Verify that --dry-run commits nothing to the database."""

    def test_dry_run_creates_no_records(self):
        _run_seed(dry_run=True, verbosity=0)

        self.assertEqual(Category.objects.count(),              0)
        self.assertEqual(Tag.objects.count(),                   0)
        self.assertEqual(Attribute.objects.count(),             0)
        self.assertEqual(AttributeValue.objects.count(),        0)
        self.assertEqual(Product.objects.count(),               0)
        self.assertEqual(ProductVariant.objects.count(),        0)
        self.assertEqual(ProductVariantAttribute.objects.count(), 0)

    def test_dry_run_output_contains_warning(self):
        stdout, _ = _run_seed(dry_run=True, verbosity=0)
        self.assertIn("DRY RUN", stdout)

    def test_dry_run_then_real_run_creates_records(self):
        _run_seed(dry_run=True, verbosity=0)
        _run_seed(verbosity=0)
        self.assertEqual(Product.objects.count(), len(PRODUCTS))

    def test_dry_run_after_real_run_leaves_data_intact(self):
        _run_seed(verbosity=0)
        product_count = Product.objects.count()
        _run_seed(dry_run=True, verbosity=0)
        # Real data must be untouched after dry-run
        self.assertEqual(Product.objects.count(), product_count)


class HeroBannerApiTest(TestCase):
    """Verify HeroBanner endpoints and admin permission controls."""

    def setUp(self):
        self.category = Category.objects.create(name="Traditional Habesha Wear", slug="traditional-habesha-wear")
        self.banner = HeroBanner.objects.create(
            title="Habesha Heritage",
            subtitle="Handwoven Shema Cotton",
            tag="Cultural",
            price_note="From ETB 2,400",
            image_url="https://res.cloudinary.com/dheg0kjs0/image/upload/sample.webp",
            category=self.category,
            sort_order=1,
            is_active=True,
        )
        self.admin_user = User.objects.create_user(
            email="admin@yoshop.et",
            full_name="Admin User",
            password="AdminPassword123!",
            is_staff=True,
        )
        self.regular_user = User.objects.create_user(
            email="shopper@yoshop.et",
            full_name="Shopper User",
            password="ShopperPassword123!",
            is_staff=False,
        )
        self.client = APIClient()

    def test_anonymous_user_can_list_hero_banners(self):
        resp = self.client.get('/api/products/hero-banners/')
        self.assertEqual(resp.status_code, 200)
        self.assertEqual(len(resp.data), 1)
        self.assertEqual(resp.data[0]['title'], "Habesha Heritage")
        self.assertEqual(resp.data[0]['category_name'], "Traditional Habesha Wear")
        self.assertEqual(resp.data[0]['target_url'], f"/products?category={self.category.id}")

    def test_anonymous_user_cannot_create_hero_banner(self):
        resp = self.client.post('/api/products/hero-banners/', {
            "title": "Unauthorized Banner",
            "image_url": "https://res.cloudinary.com/dheg0kjs0/image/upload/unauth.webp",
        })
        self.assertIn(resp.status_code, [401, 403])

    def test_regular_user_cannot_create_hero_banner(self):
        self.client.force_authenticate(user=self.regular_user)
        resp = self.client.post('/api/products/hero-banners/', {
            "title": "Regular User Banner",
            "image_url": "https://res.cloudinary.com/dheg0kjs0/image/upload/reg.webp",
        })
        self.assertEqual(resp.status_code, 403)

    def test_admin_user_can_create_hero_banner(self):
        self.client.force_authenticate(user=self.admin_user)
        payload = {
            "title": "Modern Electronics",
            "subtitle": "Smart Gadgets",
            "tag": "Tech",
            "price_note": "From ETB 5,000",
            "image_url": "https://res.cloudinary.com/dheg0kjs0/image/upload/electronics.webp",
            "category": self.category.id,
            "sort_order": 2,
            "is_active": True,
        }
        resp = self.client.post('/api/products/hero-banners/', payload)
        self.assertEqual(resp.status_code, 201)
        self.assertEqual(HeroBanner.objects.count(), 2)
        new_banner = HeroBanner.objects.get(title="Modern Electronics")
        self.assertEqual(new_banner.category_id, self.category.id)
        self.assertEqual(new_banner.image_url, payload["image_url"])

    def test_admin_user_can_update_hero_banner(self):
        self.client.force_authenticate(user=self.admin_user)
        resp = self.client.patch(f'/api/products/hero-banners/{self.banner.id}/', {
            "title": "Updated Habesha Heritage",
            "sort_order": 10,
        })
        self.assertEqual(resp.status_code, 200)
        self.banner.refresh_from_db()
        self.assertEqual(self.banner.title, "Updated Habesha Heritage")
        self.assertEqual(self.banner.sort_order, 10)

    def test_admin_user_can_delete_hero_banner(self):
        self.client.force_authenticate(user=self.admin_user)
        resp = self.client.delete(f'/api/products/hero-banners/{self.banner.id}/')
        self.assertEqual(resp.status_code, 204)
        self.assertFalse(HeroBanner.objects.filter(id=self.banner.id).exists())

    def test_photo_upload_endpoint_requires_admin(self):
        resp = self.client.post('/api/products/hero-banners/upload-photo/')
        self.assertIn(resp.status_code, [401, 403])

    def test_photo_upload_endpoint_validates_missing_file(self):
        self.client.force_authenticate(user=self.admin_user)
        resp = self.client.post('/api/products/hero-banners/upload-photo/')
        self.assertEqual(resp.status_code, 400)
        self.assertIn("No image file provided", resp.data["error"])


class ProductPaginationApiTest(TestCase):
    """Verify DRF server-side pagination on the products endpoint."""

    @classmethod
    def setUpTestData(cls):
        cls.category_a = Category.objects.create(name="Habesha Apparel", slug="habesha-apparel")
        cls.category_b = Category.objects.create(name="Ethiopian Coffee", slug="ethiopian-coffee")

        # Create 25 products to thoroughly test multi-page scenarios (12 per page)
        cls.products = []
        for i in range(25):
            category = cls.category_a if i < 15 else cls.category_b
            product = Product.objects.create(
                name=f"Paginated Test Item {i + 1:02d}",
                slug=f"paginated-test-item-{i + 1:02d}",
                category=category,
                description=f"High quality item {i + 1} with coffee blend" if i % 2 == 0 else f"Description {i + 1}",
                is_active=True,
            )
            cls.products.append(product)

    def setUp(self):
        self.client = APIClient()

    def test_page_one_returns_default_page_size_and_metadata(self):
        response = self.client.get('/api/products/?page=1')
        self.assertEqual(response.status_code, 200)
        self.assertIn('count', response.data)
        self.assertIn('next', response.data)
        self.assertIn('previous', response.data)
        self.assertIn('results', response.data)

        self.assertEqual(response.data['count'], 25)
        self.assertEqual(len(response.data['results']), 12)
        self.assertIsNone(response.data['previous'])
        self.assertIsNotNone(response.data['next'])
        self.assertIn('page=2', response.data['next'])

    def test_page_two_returns_next_set_of_products(self):
        page_1_resp = self.client.get('/api/products/?page=1')
        page_2_resp = self.client.get('/api/products/?page=2')

        self.assertEqual(page_2_resp.status_code, 200)
        self.assertEqual(len(page_2_resp.data['results']), 12)
        self.assertIsNotNone(page_2_resp.data['previous'])
        self.assertIsNotNone(page_2_resp.data['next'])
        self.assertIn('page=3', page_2_resp.data['next'])

        page_1_ids = [p['id'] for p in page_1_resp.data['results']]
        page_2_ids = [p['id'] for p in page_2_resp.data['results']]
        # Confirm no duplicate products across pages
        self.assertTrue(set(page_1_ids).isdisjoint(set(page_2_ids)))

    def test_last_page_has_remaining_items_and_null_next(self):
        # 25 items with page_size=12 -> Page 3 has 1 item
        page_3_resp = self.client.get('/api/products/?page=3')
        self.assertEqual(page_3_resp.status_code, 200)
        self.assertEqual(len(page_3_resp.data['results']), 1)
        self.assertIsNone(page_3_resp.data['next'])
        self.assertIsNotNone(page_3_resp.data['previous'])

    def test_invalid_page_number_returns_404(self):
        response = self.client.get('/api/products/?page=9999')
        self.assertEqual(response.status_code, 404)
        self.assertEqual(response.data.get('detail'), 'Invalid page.')

    def test_custom_page_size_query_param(self):
        response = self.client.get('/api/products/?page=1&page_size=5')
        self.assertEqual(response.status_code, 200)
        self.assertEqual(len(response.data['results']), 5)
        self.assertEqual(response.data['count'], 25)

    def test_pagination_with_filtering_and_search(self):
        # Filter by category_b which has 10 items
        response = self.client.get(f'/api/products/?category={self.category_b.id}&page=1')
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data['count'], 10)
        self.assertEqual(len(response.data['results']), 10)
        self.assertIsNone(response.data['next'])

        # Search for "coffee" in description/name/category
        search_resp = self.client.get('/api/products/?search=coffee&page=1')
        self.assertEqual(search_resp.status_code, 200)
        self.assertGreater(search_resp.data['count'], 0)
        matched_ids = [p['id'] for p in search_resp.data['results']]
        for product in Product.objects.filter(id__in=matched_ids):
            self.assertTrue(
                'coffee' in product.name.lower()
                or 'coffee' in (product.description or '').lower()
                or 'coffee' in product.category.name.lower()
            )

    def test_all_query_param_bypasses_pagination(self):
        response = self.client.get('/api/products/?all=true')
        self.assertEqual(response.status_code, 200)
        self.assertIsInstance(response.data, list)
        self.assertEqual(len(response.data), 25)


class ProductReviewSystemApiTest(TestCase):
    """Verify end-to-end review lifecycle, purchase verification, voting, moderation, and aggregation."""

    def setUp(self):
        self.client = APIClient()

        # Users
        self.buyer_a = User.objects.create_user(
            email="buyer_a@yoshop.et",
            full_name="Abebe Bikila",
            password="SecurePassword123!",
        )
        self.buyer_b = User.objects.create_user(
            email="buyer_b@yoshop.et",
            full_name="Derartu Tulu",
            password="SecurePassword123!",
        )
        self.admin = User.objects.create_user(
            email="moderator@yoshop.et",
            full_name="Staff Moderator",
            password="SecurePassword123!",
            is_staff=True,
        )

        # Catalog setup
        self.category = Category.objects.create(name="Ethiopian Coffee", slug="ethiopian-coffee-reviews")
        self.product = Product.objects.create(
            name="Harrar Longberry Raw Coffee",
            slug="harrar-longberry-raw-coffee",
            category=self.category,
            description="Wild mocha and blackberry natural sun-dried Ethiopian coffee.",
            is_active=True,
        )
        self.variant = ProductVariant.objects.create(
            product=self.product,
            sku="HARRAR-RAW-1KG",
            price="950.00",
            stock=100,
            is_active=True,
        )

    def _create_order_for_user(self, user, variant, order_status="completed", fulfillment_status="delivered"):
        from project_apps.orders.models import Order, OrderItem
        order = Order.objects.create(
            user=user,
            order_number=f"ORD-REV-{user.id}-{variant.id}",
            status=order_status,
            payment_status="paid",
            fulfillment_status=fulfillment_status,
            subtotal=950.00,
            shipping_fee=50.00,
            discount_amount=0.00,
            tax_amount=0.00,
            total=1000.00,
            shipping_address={"city": "Addis Ababa", "street": "Bole Road"},
        )
        OrderItem.objects.create(
            order=order,
            variant=variant,
            product_name=variant.product.name,
            sku=variant.sku,
            unit_price=950.00,
            quantity=1,
            line_total=950.00,
        )
        return order

    def test_anonymous_cannot_create_review(self):
        resp = self.client.post(f'/api/products/{self.product.id}/reviews/', {
            "rating": 5,
            "title": "Superb Ethiopian Coffee",
            "comment": "Authentic aroma and wild berry flavor. Truly impressive quality product.",
        })
        self.assertEqual(resp.status_code, 401)

    def test_user_without_purchase_cannot_create_review(self):
        self.client.force_authenticate(user=self.buyer_a)
        resp = self.client.post(f'/api/products/{self.product.id}/reviews/', {
            "rating": 5,
            "title": "Superb Ethiopian Coffee",
            "comment": "Authentic aroma and wild berry flavor. Truly impressive quality product.",
        })
        self.assertEqual(resp.status_code, 403)
        self.assertEqual(resp.data.get('reason'), 'NOT_PURCHASED')

    def test_user_with_uncompleted_order_cannot_create_review(self):
        # Order exists but is in PENDING/UNFULFILLED state
        self._create_order_for_user(
            self.buyer_a, self.variant,
            order_status="pending", fulfillment_status="unfulfilled"
        )
        self.client.force_authenticate(user=self.buyer_a)

        resp = self.client.post(f'/api/products/{self.product.id}/reviews/', {
            "rating": 5,
            "title": "Superb Ethiopian Coffee",
            "comment": "Authentic aroma and wild berry flavor. Truly impressive quality product.",
        })
        self.assertEqual(resp.status_code, 403)
        self.assertEqual(resp.data.get('reason'), 'ORDER_IN_PROGRESS')

    def test_user_with_completed_order_can_create_review(self):
        self._create_order_for_user(self.buyer_a, self.variant, order_status="completed")
        self.client.force_authenticate(user=self.buyer_a)

        resp = self.client.post(f'/api/products/{self.product.id}/reviews/', {
            "rating": 5,
            "title": "Outstanding Fresh Roast",
            "comment": "The natural sun-dried fruit notes are unmistakably Harrar. Highly recommend!",
        })
        self.assertEqual(resp.status_code, 201)
        self.assertEqual(resp.data['rating'], 5)
        self.assertEqual(resp.data['title'], "Outstanding Fresh Roast")
        self.assertEqual(resp.data['status'], "PENDING")
        self.assertFalse(resp.data['is_approved'])
        self.assertTrue(resp.data['verified_purchase'])

    def test_one_review_per_product_rule_and_duplicate_prevention(self):
        self._create_order_for_user(self.buyer_a, self.variant, order_status="completed")
        self.client.force_authenticate(user=self.buyer_a)

        # First review submission
        resp_1 = self.client.post(f'/api/products/{self.product.id}/reviews/', {
            "rating": 5,
            "title": "Initial Great Feedback",
            "comment": "The natural sun-dried fruit notes are unmistakably Harrar. Highly recommend!",
        })
        self.assertEqual(resp_1.status_code, 201)

        # Second review submission should be rejected with 409 CONFLICT
        resp_2 = self.client.post(f'/api/products/{self.product.id}/reviews/', {
            "rating": 4,
            "title": "Attempting Duplicate Review",
            "comment": "Trying to submit another review for the same product to test uniqueness.",
        })
        self.assertEqual(resp_2.status_code, 409)
        self.assertEqual(resp_2.data.get('reason'), 'ALREADY_REVIEWED')

    def test_rating_validation_rejects_out_of_bounds_and_non_integers(self):
        self._create_order_for_user(self.buyer_a, self.variant, order_status="completed")
        self.client.force_authenticate(user=self.buyer_a)

        for invalid_rating in [0, 6, -1, 3.5]:
            resp = self.client.post(f'/api/products/{self.product.id}/reviews/', {
                "rating": invalid_rating,
                "title": "Valid Review Title",
                "comment": "Valid description length containing more than twenty characters for testing.",
            })
            self.assertEqual(resp.status_code, 400)

    def test_review_content_length_validation(self):
        self._create_order_for_user(self.buyer_a, self.variant, order_status="completed")
        self.client.force_authenticate(user=self.buyer_a)

        # Title too short (< 5 chars)
        resp_short_title = self.client.post(f'/api/products/{self.product.id}/reviews/', {
            "rating": 5,
            "title": "Good",
            "comment": "Valid description length containing more than twenty characters for testing.",
        })
        self.assertEqual(resp_short_title.status_code, 400)

        # Comment too short (< 20 chars)
        resp_short_comment = self.client.post(f'/api/products/{self.product.id}/reviews/', {
            "rating": 5,
            "title": "Valid Review Title",
            "comment": "Too short.",
        })
        self.assertEqual(resp_short_comment.status_code, 400)

    def test_unapproved_review_not_publicly_visible_and_not_in_average_rating(self):
        self._create_order_for_user(self.buyer_a, self.variant, order_status="completed")
        self.client.force_authenticate(user=self.buyer_a)

        # Create review (starts in PENDING status)
        self.client.post(f'/api/products/{self.product.id}/reviews/', {
            "rating": 5,
            "title": "Pending Moderation Item",
            "comment": "This review is pending and must not show up in the public list or aggregate.",
        })

        # Public list should return 0 reviews
        public_resp = self.client.get(f'/api/products/{self.product.id}/reviews/')
        self.assertEqual(public_resp.status_code, 200)
        self.assertEqual(public_resp.data['count'], 0)

        # Rating summary should return 0.0 average and 0 reviews
        summary_resp = self.client.get(f'/api/products/{self.product.id}/rating-summary/')
        self.assertEqual(summary_resp.status_code, 200)
        self.assertEqual(summary_resp.data['total_reviews'], 0)
        self.assertEqual(summary_resp.data['average_rating'], 0.0)

    def test_customer_can_retrieve_update_and_delete_own_review(self):
        self._create_order_for_user(self.buyer_a, self.variant, order_status="completed")
        self.client.force_authenticate(user=self.buyer_a)

        create_resp = self.client.post(f'/api/products/{self.product.id}/reviews/', {
            "rating": 4,
            "title": "Initial Great Feedback",
            "comment": "Very nice aroma and delicious finish. Would recommend to friends.",
        })
        review_id = create_resp.data['id']

        # Approve review first to test editing resets status
        review = ProductReview.objects.get(id=review_id)
        review.status = ProductReview.ReviewStatus.APPROVED
        review.is_approved = True
        review.save()

        # Customer updates review
        update_resp = self.client.patch(f'/api/my-reviews/{review_id}/', {
            "rating": 5,
            "title": "Updated Even Better Review",
            "comment": "After another brewing, this coffee definitely deserves a full five stars!",
        })
        self.assertEqual(update_resp.status_code, 200)

        # Verify editing resets status to PENDING for re-moderation
        review.refresh_from_db()
        self.assertEqual(review.status, ProductReview.ReviewStatus.PENDING)
        self.assertFalse(review.is_approved)

        # Customer deletes own review
        delete_resp = self.client.delete(f'/api/my-reviews/{review_id}/')
        self.assertEqual(delete_resp.status_code, 204)
        self.assertFalse(ProductReview.objects.filter(id=review_id).exists())

    def test_customer_cannot_update_another_users_review(self):
        self._create_order_for_user(self.buyer_a, self.variant, order_status="completed")
        review = ProductReview.objects.create(
            user=self.buyer_a,
            product=self.product,
            rating=5,
            title="Abebe's Great Review",
            comment="Wonderful coffee that represents Ethiopian coffee tradition wonderfully.",
            status=ProductReview.ReviewStatus.APPROVED,
            is_approved=True,
        )

        # User B attempts to edit User A's review
        self.client.force_authenticate(user=self.buyer_b)
        resp = self.client.patch(f'/api/my-reviews/{review.id}/', {
            "rating": 1,
            "title": "Malicious Tampering",
            "comment": "Attempting to change another customer's review text maliciously.",
        })
        self.assertIn(resp.status_code, [403, 404])

    def test_review_voting_helpful_and_unhelpful(self):
        review = ProductReview.objects.create(
            user=self.buyer_a,
            product=self.product,
            rating=5,
            title="Abebe's Coffee Review",
            comment="Authentic flavors and wonderful customer service from the sellers.",
            status=ProductReview.ReviewStatus.APPROVED,
            is_approved=True,
        )

        # Buyer B votes HELPFUL
        self.client.force_authenticate(user=self.buyer_b)
        vote_resp = self.client.post(f'/api/reviews/{review.id}/vote/', {
            "vote_type": "HELPFUL",
        })
        self.assertEqual(vote_resp.status_code, 201)
        self.assertEqual(vote_resp.data['helpful_votes'], 1)
        self.assertEqual(vote_resp.data['unhelpful_votes'], 0)
        self.assertEqual(vote_resp.data['user_vote'], 'HELPFUL')

        # Buyer B switches vote to NOT_HELPFUL
        switch_resp = self.client.post(f'/api/reviews/{review.id}/vote/', {
            "vote_type": "NOT_HELPFUL",
        })
        self.assertEqual(switch_resp.status_code, 200)
        self.assertEqual(switch_resp.data['helpful_votes'], 0)
        self.assertEqual(switch_resp.data['unhelpful_votes'], 1)

        # Buyer B removes vote
        delete_resp = self.client.delete(f'/api/reviews/{review.id}/vote/')
        self.assertEqual(delete_resp.status_code, 200)
        self.assertEqual(delete_resp.data['unhelpful_votes'], 0)

    def test_user_cannot_vote_on_own_review(self):
        review = ProductReview.objects.create(
            user=self.buyer_a,
            product=self.product,
            rating=5,
            title="Self Review to Test Voting",
            comment="Checking that authors cannot artificially boost their own helpfulness count.",
            status=ProductReview.ReviewStatus.APPROVED,
            is_approved=True,
        )

        self.client.force_authenticate(user=self.buyer_a)
        resp = self.client.post(f'/api/reviews/{review.id}/vote/', {
            "vote_type": "HELPFUL",
        })
        self.assertEqual(resp.status_code, 400)
        self.assertIn("cannot vote on your own review", resp.data['detail'])

    def test_rating_summary_aggregation_accuracy(self):
        # Create approved reviews: 2x 5-star, 1x 4-star, 1x 3-star
        # Expected total: 4 reviews, Average: (5+5+4+3)/4 = 4.25 -> 4.3 rounded
        ProductReview.objects.create(
            user=self.buyer_a, product=self.product, rating=5,
            title="5 Star Review One", comment="Description is twenty characters minimum long.",
            status=ProductReview.ReviewStatus.APPROVED, is_approved=True,
        )
        ProductReview.objects.create(
            user=self.buyer_b, product=self.product, rating=5,
            title="5 Star Review Two", comment="Description is twenty characters minimum long.",
            status=ProductReview.ReviewStatus.APPROVED, is_approved=True,
        )
        user_c = User.objects.create_user(email="user_c@yoshop.et", full_name="User C", password="Pass123!Password")
        ProductReview.objects.create(
            user=user_c, product=self.product, rating=4,
            title="4 Star Review Three", comment="Description is twenty characters minimum long.",
            status=ProductReview.ReviewStatus.APPROVED, is_approved=True,
        )
        user_d = User.objects.create_user(email="user_d@yoshop.et", full_name="User D", password="Pass123!Password")
        ProductReview.objects.create(
            user=user_d, product=self.product, rating=3,
            title="3 Star Review Four", comment="Description is twenty characters minimum long.",
            status=ProductReview.ReviewStatus.APPROVED, is_approved=True,
        )

        resp = self.client.get(f'/api/products/{self.product.id}/rating-summary/')
        self.assertEqual(resp.status_code, 200)
        self.assertEqual(resp.data['total_reviews'], 4)
        self.assertEqual(resp.data['average_rating'], 4.2)
        self.assertEqual(resp.data['rating_distribution']['5'], 2)
        self.assertEqual(resp.data['rating_distribution']['4'], 1)
        self.assertEqual(resp.data['rating_distribution']['3'], 1)
        self.assertEqual(resp.data['rating_percentages']['5'], 50.0)
        self.assertEqual(resp.data['rating_percentages']['4'], 25.0)

    def test_admin_can_approve_reject_and_flag_reviews(self):
        review = ProductReview.objects.create(
            user=self.buyer_a,
            product=self.product,
            rating=5,
            title="Moderation Test Review",
            comment="Review that will be approved, rejected, and flagged by admin staff.",
            status=ProductReview.ReviewStatus.PENDING,
            is_approved=False,
        )

        self.client.force_authenticate(user=self.admin)

        # Approve review
        resp_approve = self.client.post(f'/api/products/admin/reviews/{review.id}/approve/')
        self.assertEqual(resp_approve.status_code, 200)
        review.refresh_from_db()
        self.assertEqual(review.status, ProductReview.ReviewStatus.APPROVED)
        self.assertTrue(review.is_approved)

        # Reject review
        resp_reject = self.client.post(f'/api/products/admin/reviews/{review.id}/reject/')
        self.assertEqual(resp_reject.status_code, 200)
        review.refresh_from_db()
        self.assertEqual(review.status, ProductReview.ReviewStatus.REJECTED)
        self.assertFalse(review.is_approved)

        # Flag review
        resp_flag = self.client.post(f'/api/products/admin/reviews/{review.id}/flag/')
        self.assertEqual(resp_flag.status_code, 200)
        review.refresh_from_db()
        self.assertEqual(review.status, ProductReview.ReviewStatus.FLAGGED)
        self.assertFalse(review.is_approved)


from rest_framework.test import APITestCase


class ProductListPromotionSummaryTests(APITestCase):
    def test_product_list_exposes_discount_percentage_and_original_price(self):
        from datetime import timedelta
        from decimal import Decimal
        from django.utils import timezone
        from project_apps.products.models import Category, Product, ProductVariant

        cat = Category.objects.create(name="Promo Cat", slug="promo-cat")
        prod = Product.objects.create(
            name="Discounted Jacket",
            slug="discounted-jacket",
            category=cat,
            is_active=True,
        )
        now = timezone.now()
        ProductVariant.objects.create(
            product=prod,
            sku="JKT-DISC-1",
            price=Decimal("4000.00"),
            discount_price=Decimal("3000.00"),
            discount_start=now - timedelta(days=1),
            discount_end=now + timedelta(days=10),
            stock=12,
            is_active=True,
        )

        res = self.client.get("/api/products/products/?on_sale=true")
        self.assertEqual(res.status_code, 200)
        results = res.json()["results"]
        self.assertEqual(len(results), 1)
        row = results[0]
        self.assertEqual(Decimal(str(row["min_price"])), Decimal("3000.00"))
        self.assertEqual(Decimal(str(row["original_min_price"])), Decimal("4000.00"))
        self.assertEqual(row["discount_percentage"], 25.0)
        self.assertEqual(row["applied_promotion"], "variant_discount")




