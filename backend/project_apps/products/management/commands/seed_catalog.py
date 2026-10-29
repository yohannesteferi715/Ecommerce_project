"""
YoSHop Catalog Database Seeding Management Command
Usage:
    python manage.py seed_catalog [options]

Options:
    --dry-run       Test seeding without writing changes to the database.
    --skip-images   Skip image downloads and Cloudinary uploads for faster local seeding.
    --reset         Wipe seeded catalog data before re-seeding (preserves non-seed users and orders).
    --update        Update existing records in place instead of skipping them.
    -v {0,1,2,3}    Verbosity level (default: 1).
"""

from decimal import Decimal
from django.core.management.base import BaseCommand
from django.db import transaction
from django.utils import timezone
from django.contrib.auth import get_user_model

from project_apps.products.models import (
    Category,
    Attribute,
    AttributeValue,
    Tag,
    Product,
    ProductVariant,
    ProductVariantAttribute,
    ProductImage,
    ProductReview,
)

from .yoshop_data.categories import CATEGORIES_DATA
from .yoshop_data.attributes import ATTRIBUTES_DATA
from .yoshop_data.tags import TAGS_DATA
from .yoshop_data.products import PRODUCTS_DATA
from .yoshop_data.reviews import SEED_CUSTOMERS, REVIEWS_DATA
from .yoshop_data.image_engine import CloudinaryImageEngine

User = get_user_model()


class DryRunRollback(Exception):
    """Custom exception raised to roll back transaction cleanly on dry run."""
    pass


class Command(BaseCommand):
    help = "Seed YoSHop Ethiopian e-commerce catalog with categories, products, variants, and Cloudinary images."

    def add_arguments(self, parser):
        parser.add_argument(
            "--dry-run",
            action="store_true",
            help="Simulate seed execution inside a transaction and roll back changes.",
        )
        parser.add_argument(
            "--skip-images",
            action="store_true",
            help="Skip Cloudinary uploads and remote image fetching for fast offline seeding.",
        )
        parser.add_argument(
            "--reset",
            action="store_true",
            help="Delete existing catalog data (categories, products, variants, reviews) before seeding.",
        )
        parser.add_argument(
            "--update",
            action="store_true",
            help="Update existing records in the database with seed data.",
        )

    def handle(self, *args, **options):
        dry_run = options["dry_run"]
        skip_images = options["skip_images"]
        reset = options["reset"]
        update = options["update"]
        verbosity = options["verbosity"]

        self.stdout.write(self.style.MIGRATE_HEADING("=================================================="))
        self.stdout.write(self.style.MIGRATE_HEADING("   YoSHop Ethiopian E-Commerce Seeding System     "))
        self.stdout.write(self.style.MIGRATE_HEADING("=================================================="))
        self.stdout.write(f"Dry Run:     {dry_run}")
        self.stdout.write(f"Skip Images: {skip_images}")
        self.stdout.write(f"Reset:       {reset}")
        self.stdout.write(f"Update:      {update}")
        self.stdout.write("--------------------------------------------------")

        image_engine = CloudinaryImageEngine(
            stdout=self.stdout,
            stderr=self.stderr,
            verbosity=verbosity,
        )

        try:
            with transaction.atomic():
                if reset:
                    self.reset_catalog()

                stats = {
                    "categories_created": 0,
                    "categories_updated": 0,
                    "attributes_created": 0,
                    "attribute_values_created": 0,
                    "tags_created": 0,
                    "customers_created": 0,
                    "products_created": 0,
                    "products_updated": 0,
                    "variants_created": 0,
                    "variants_updated": 0,
                    "variant_attributes_created": 0,
                    "images_created": 0,
                    "reviews_created": 0,
                }

                # 1. Seed Categories
                self.seed_categories(stats, image_engine, skip_images, dry_run, update, verbosity)

                # 2. Seed Attributes & Values
                self.seed_attributes(stats, update, verbosity)

                # 3. Seed Merchandising Tags
                self.seed_tags(stats, update, verbosity)

                # 4. Seed Demo Customers
                self.seed_customers(stats, verbosity)

                # 5. Seed Products & Variants
                self.seed_products(stats, image_engine, skip_images, dry_run, update, verbosity)

                # 6. Seed Product Reviews
                self.seed_reviews(stats, verbosity)

                # Output summary
                self.print_summary(stats, image_engine, dry_run, skip_images)

                if dry_run:
                    self.stdout.write(self.style.WARNING("\n[DRY RUN] Rolling back all database transactions..."))
                    raise DryRunRollback()

        except DryRunRollback:
            self.stdout.write(self.style.SUCCESS("[DRY RUN] Rollback complete. Zero database modifications persisted."))

    def reset_catalog(self):
        """Wipe existing seeded catalog data without touching non-seed users or real orders."""
        self.stdout.write(self.style.WARNING("Resetting catalog data..."))
        # Delete demo customer reviews
        ProductReview.objects.all().delete()
        ProductVariantAttribute.objects.all().delete()
        ProductImage.objects.all().delete()
        ProductVariant.objects.all().delete()
        Product.objects.all().delete()
        AttributeValue.objects.all().delete()
        Attribute.objects.all().delete()
        Category.objects.all().delete()
        Tag.objects.all().delete()
        # Delete demo customer accounts
        User.objects.filter(email__endswith="@yoshop.et").delete()
        self.stdout.write(self.style.SUCCESS("Catalog reset completed."))

    def seed_categories(self, stats, image_engine, skip_images, dry_run, update, verbosity):
        self.stdout.write("Seeding categories...")
        # Pass 1: Top-level categories
        top_level = [c for c in CATEGORIES_DATA if c[2] is None]
        for name, slug, parent_slug, description, sort_order, featured, image_seed in top_level:
            category, created = Category.objects.get_or_create(
                slug=slug,
                defaults={
                    "name": name,
                    "description": description,
                    "sort_order": sort_order,
                    "featured": featured,
                    "is_active": True,
                },
            )
            if created:
                stats["categories_created"] += 1
            elif update:
                category.name = name
                category.description = description
                category.sort_order = sort_order
                category.featured = featured
                category.is_active = True
                category.save()
                stats["categories_updated"] += 1

            if not skip_images and (created or update):
                public_id = f"yoshop/categories/{slug}"
                img_id = image_engine.upload_image(
                    public_id=public_id,
                    title=name,
                    category_slug=slug,
                    dry_run=dry_run,
                    skip_images=skip_images,
                )
                if img_id and not category.image:
                    category.image.name = img_id
                    category.save(update_fields=["image"])

        # Pass 2: Subcategories
        subcategories = [c for c in CATEGORIES_DATA if c[2] is not None]
        for name, slug, parent_slug, description, sort_order, featured, image_seed in subcategories:
            parent = Category.objects.filter(slug=parent_slug).first()
            category, created = Category.objects.get_or_create(
                slug=slug,
                defaults={
                    "name": name,
                    "parent": parent,
                    "description": description,
                    "sort_order": sort_order,
                    "featured": featured,
                    "is_active": True,
                },
            )
            if created:
                stats["categories_created"] += 1
            elif update:
                category.name = name
                category.parent = parent
                category.description = description
                category.sort_order = sort_order
                category.featured = featured
                category.is_active = True
                category.save()
                stats["categories_updated"] += 1

            if not skip_images and (created or update):
                public_id = f"yoshop/categories/{slug}"
                img_id = image_engine.upload_image(
                    public_id=public_id,
                    title=name,
                    category_slug=slug,
                    dry_run=dry_run,
                    skip_images=skip_images,
                )
                if img_id and not category.image:
                    category.image.name = img_id
                    category.save(update_fields=["image"])

    def seed_attributes(self, stats, update, verbosity):
        self.stdout.write("Seeding product attributes & values...")
        for attr_name, values in ATTRIBUTES_DATA:
            attribute, _ = Attribute.objects.get_or_create(name=attr_name)
            stats["attributes_created"] += 1
            for val_str, is_default, sort_order in values:
                val_obj, val_created = AttributeValue.objects.get_or_create(
                    attribute=attribute,
                    value=val_str,
                    defaults={
                        "is_default": is_default,
                        "sort_order": sort_order,
                    },
                )
                if val_created:
                    stats["attribute_values_created"] += 1
                elif update:
                    val_obj.is_default = is_default
                    val_obj.sort_order = sort_order
                    val_obj.save()

    def seed_tags(self, stats, update, verbosity):
        self.stdout.write("Seeding merchandising tags...")
        for tag_data in TAGS_DATA:
            tag, created = Tag.objects.get_or_create(
                slug=tag_data["slug"],
                defaults={"name": tag_data["name"]},
            )
            if created:
                stats["tags_created"] += 1
            elif update:
                tag.name = tag_data["name"]
                tag.save()

    def seed_customers(self, stats, verbosity):
        self.stdout.write("Seeding demo customer accounts...")
        for cust in SEED_CUSTOMERS:
            user, created = User.objects.get_or_create(
                email=cust["email"],
                defaults={"full_name": cust["full_name"], "is_active": True},
            )
            if created:
                user.set_password(cust["password"])
                user.save()
                stats["customers_created"] += 1

    def seed_products(self, stats, image_engine, skip_images, dry_run, update, verbosity):
        self.stdout.write(f"Seeding {len(PRODUCTS_DATA)} products & variants...")
        now = timezone.now()

        for p_data in PRODUCTS_DATA:
            category = Category.objects.filter(slug=p_data["category_slug"]).first()
            if not category:
                category = Category.objects.filter(slug="groceries-food").first()

            product, created = Product.objects.get_or_create(
                slug=p_data["slug"],
                defaults={
                    "name": p_data["name"],
                    "category": category,
                    "description": p_data["description"],
                    "views_count": p_data.get("views_count", 0),
                    "sales_count": p_data.get("sales_count", 0),
                    "is_active": True,
                },
            )
            if created:
                stats["products_created"] += 1
            elif update:
                product.name = p_data["name"]
                product.category = category
                product.description = p_data["description"]
                product.views_count = p_data.get("views_count", 0)
                product.sales_count = p_data.get("sales_count", 0)
                product.is_active = True
                product.save()
                stats["products_updated"] += 1

            # Attach Tags
            tags = Tag.objects.filter(slug__in=p_data.get("tags", []))
            product.tags.set(tags)

            # Primary Cloudinary Featured Image
            if not skip_images and (created or update or not product.featured_image):
                feat_public_id = f"yoshop/products/{category.slug}/{product.slug}/featured"
                img_id = image_engine.upload_image(
                    public_id=feat_public_id,
                    title=product.name,
                    category_slug=category.slug,
                    dry_run=dry_run,
                    skip_images=skip_images,
                )
                if img_id:
                    product.featured_image.name = img_id
                    product.save(update_fields=["featured_image"])

            # Seed Variants
            for v_data in p_data["variants"]:
                sku = v_data["sku"]
                price = v_data["price"]
                discount_price = v_data.get("discount_price")
                discount_days = v_data.get("discount_days")

                discount_start = None
                discount_end = None
                if discount_price and discount_days:
                    discount_start = now - timezone.timedelta(days=2)
                    discount_end = now + timezone.timedelta(days=discount_days)

                variant, v_created = ProductVariant.objects.get_or_create(
                    sku=sku,
                    defaults={
                        "product": product,
                        "price": price,
                        "discount_price": discount_price,
                        "discount_start": discount_start,
                        "discount_end": discount_end,
                        "stock": v_data.get("stock", 10),
                        "weight": v_data.get("weight"),
                        "dimensions": v_data.get("dimensions"),
                        "is_active": v_data.get("is_active", True),
                    },
                )
                if v_created:
                    stats["variants_created"] += 1
                elif update:
                    variant.product = product
                    variant.price = price
                    variant.discount_price = discount_price
                    variant.discount_start = discount_start
                    variant.discount_end = discount_end
                    variant.stock = v_data.get("stock", 10)
                    variant.weight = v_data.get("weight")
                    variant.dimensions = v_data.get("dimensions")
                    variant.is_active = v_data.get("is_active", True)
                    variant.save()
                    stats["variants_updated"] += 1

                # Variant Attributes
                for attr_name, val_str in v_data.get("attributes", {}).items():
                    attr_obj = Attribute.objects.filter(name=attr_name).first()
                    if attr_obj:
                        val_obj = AttributeValue.objects.filter(attribute=attr_obj, value=val_str).first()
                        if val_obj:
                            _, attr_created = ProductVariantAttribute.objects.get_or_create(
                                variant=variant,
                                attribute=attr_obj,
                                value=val_obj,
                            )
                            if attr_created:
                                stats["variant_attributes_created"] += 1

            # Seed Gallery Images
            gallery_seeds = p_data.get("gallery_seeds", [])
            for idx, g_seed in enumerate(gallery_seeds, start=1):
                if not skip_images:
                    gal_public_id = f"yoshop/products/{category.slug}/{product.slug}/gallery_{idx}"
                    img_id = image_engine.upload_image(
                        public_id=gal_public_id,
                        title=f"{product.name} Gallery {idx}",
                        category_slug=category.slug,
                        dry_run=dry_run,
                        skip_images=skip_images,
                    )
                    if img_id:
                        p_img, img_created = ProductImage.objects.get_or_create(
                            product=product,
                            sort_order=idx,
                            defaults={
                                "image": img_id,
                                "alt_text": f"{product.name} detail view {idx}",
                                "is_featured": False,
                            },
                        )
                        if img_created:
                            stats["images_created"] += 1

    def seed_reviews(self, stats, verbosity):
        self.stdout.write("Seeding customer reviews...")
        for prod_slug, cust_email, rating, comment, is_approved in REVIEWS_DATA:
            product = Product.objects.filter(slug=prod_slug).first()
            user = User.objects.filter(email=cust_email).first()
            if product and user:
                review, created = ProductReview.objects.get_or_create(
                    product=product,
                    user=user,
                    defaults={
                        "rating": rating,
                        "comment": comment,
                        "is_approved": is_approved,
                    },
                )
                if created:
                    stats["reviews_created"] += 1

    def print_summary(self, stats, image_engine, dry_run, skip_images):
        self.stdout.write(self.style.SUCCESS("\n=================================================="))
        self.stdout.write(self.style.SUCCESS("           YoSHop Seeding Summary                 "))
        self.stdout.write(self.style.SUCCESS("=================================================="))
        self.stdout.write(f"Categories Created:         {stats['categories_created']}")
        self.stdout.write(f"Categories Updated:         {stats['categories_updated']}")
        self.stdout.write(f"Attributes Created:         {stats['attributes_created']}")
        self.stdout.write(f"Attribute Values Created:   {stats['attribute_values_created']}")
        self.stdout.write(f"Merchandising Tags Created: {stats['tags_created']}")
        self.stdout.write(f"Demo Customers Created:     {stats['customers_created']}")
        self.stdout.write(f"Products Created:           {stats['products_created']}")
        self.stdout.write(f"Products Updated:           {stats['products_updated']}")
        self.stdout.write(f"Variants Created:           {stats['variants_created']}")
        self.stdout.write(f"Variants Updated:           {stats['variants_updated']}")
        self.stdout.write(f"Variant Attributes Linked:  {stats['variant_attributes_created']}")
        self.stdout.write(f"Gallery Images Created:     {stats['images_created']}")
        self.stdout.write(f"Approved Reviews Created:   {stats['reviews_created']}")
        self.stdout.write("--------------------------------------------------")
        if not skip_images:
            self.stdout.write(f"Cloudinary Uploads:         {image_engine.uploaded_count}")
            self.stdout.write(f"Cloudinary Existing/Skipped:{image_engine.skipped_count}")
            self.stdout.write(f"Cloudinary Errors:          {image_engine.error_count}")
        else:
            self.stdout.write("Cloudinary Uploads:         SKIPPED (--skip-images)")
        self.stdout.write(self.style.SUCCESS("=================================================="))
