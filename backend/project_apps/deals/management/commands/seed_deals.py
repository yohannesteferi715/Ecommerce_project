"""
Seed deals and flash sales campaigns with realistic Ethiopian e-commerce products.
Usage:
    python manage.py seed_deals [--reset]
"""

from decimal import Decimal
from datetime import timedelta
from django.core.management.base import BaseCommand
from django.db import transaction, models
from django.db.models import Q
from django.utils import timezone
from django.contrib.auth import get_user_model

from project_apps.deals.models import Deal, DealItem
from project_apps.products.models import Product, ProductVariant

User = get_user_model()


class Command(BaseCommand):
    help = "Seed promotional deals, flash sales, and holiday campaigns with real product variants."

    def add_arguments(self, parser):
        parser.add_argument(
            '--reset',
            action='store_true',
            help='Wipe existing deals before re-seeding.',
        )

    def handle(self, *args, **options):
        reset = options.get('reset', False)
        now = timezone.now()

        admin_user = User.objects.filter(is_superuser=True).first() or User.objects.filter(is_staff=True).first()

        with transaction.atomic():
            if reset:
                self.stdout.write("Deleting existing deals...")
                DealItem.objects.all().delete()
                Deal.objects.all().delete()

            # Helper to find a variant by product keyword or slug
            def find_variant(keyword, exclude_variant_ids=None):
                exclude_variant_ids = exclude_variant_ids or set()
                qs = Product.objects.filter(is_active=True).filter(
                    models.Q(name__icontains=keyword) | models.Q(slug__icontains=keyword)
                )
                for prod in qs:
                    for var in prod.variants.filter(is_active=True, stock__gt=0):
                        if var.id not in exclude_variant_ids:
                            return var
                return None

            used_variant_ids = set()

            # Campaign 1: Ethiopian Holiday & Meskel Mega Sale (FEATURED & ACTIVE)
            deal1, _ = Deal.objects.get_or_create(
                name="Ethiopian Holiday & Meskel Mega Sale",
                defaults={
                    "description": "Celebrate the festive season with up to 40% off on authentic handcrafted Habesha Kemis, four-fold Gabi blankets, Jebena Buna ceremony sets, and genuine Anbessa leather chukka boots.",
                    "start_date": now - timedelta(days=2),
                    "end_date": now + timedelta(days=12),
                    "status": Deal.DealStatus.ACTIVE,
                    "is_featured": True,
                    "created_by": admin_user,
                },
            )
            deal1.status = Deal.DealStatus.ACTIVE
            deal1.is_featured = True
            deal1.start_date = now - timedelta(days=2)
            deal1.end_date = now + timedelta(days=12)
            deal1.save()

            deal1_keywords = [
                ("Kemis", Decimal("0.70"), 25, 6),
                ("Shema", Decimal("0.75"), 30, 8),
                ("Anbessa", Decimal("0.72"), 20, 5),
                ("Gabi", Decimal("0.75"), 40, 11),
                ("Buna", Decimal("0.65"), 50, 14),
                ("Jebena", Decimal("0.70"), 35, 9),
            ]

            for kw, discount_factor, limit, sold in deal1_keywords:
                var = find_variant(kw, used_variant_ids)
                if var:
                    used_variant_ids.add(var.id)
                    discounted = (var.price * discount_factor).quantize(Decimal("0.01"))
                    if discounted >= var.price:
                        discounted = var.price - Decimal("10.00")
                    if discounted <= Decimal("0.00"):
                        discounted = Decimal("1.00")
                    DealItem.objects.update_or_create(
                        deal=deal1,
                        variant=var,
                        defaults={
                            "deal_price": discounted,
                            "quantity_limit": limit,
                            "quantity_sold": min(sold, limit - 1),
                        },
                    )

            # Campaign 2: Tech Flash Deals & Electronics Blowout (FEATURED & ACTIVE)
            deal2, _ = Deal.objects.get_or_create(
                name="Tech Flash Deals & Electronics Blowout",
                defaults={
                    "description": "Exclusive limited-time price drops on 4K UHD smart TVs, Sony noise-canceling headphones, fast GaN chargers, and flagship smartphones.",
                    "start_date": now - timedelta(days=1),
                    "end_date": now + timedelta(days=8),
                    "status": Deal.DealStatus.ACTIVE,
                    "is_featured": True,
                    "created_by": admin_user,
                },
            )
            deal2.status = Deal.DealStatus.ACTIVE
            deal2.is_featured = True
            deal2.start_date = now - timedelta(days=1)
            deal2.end_date = now + timedelta(days=8)
            deal2.save()

            deal2_keywords = [
                ("Sony WH", Decimal("0.80"), 15, 4),
                ("Awash 55", Decimal("0.82"), 10, 3),
                ("iPhone", Decimal("0.90"), 12, 5),
                ("PowerCore", Decimal("0.70"), 40, 15),
                ("GaN", Decimal("0.72"), 50, 18),
                ("100W USB", Decimal("0.68"), 80, 26),
            ]

            for kw, discount_factor, limit, sold in deal2_keywords:
                var = find_variant(kw, used_variant_ids)
                if var:
                    used_variant_ids.add(var.id)
                    discounted = (var.price * discount_factor).quantize(Decimal("0.01"))
                    if discounted >= var.price:
                        discounted = var.price - Decimal("10.00")
                    if discounted <= Decimal("0.00"):
                        discounted = Decimal("1.00")
                    DealItem.objects.update_or_create(
                        deal=deal2,
                        variant=var,
                        defaults={
                            "deal_price": discounted,
                            "quantity_limit": limit,
                            "quantity_sold": min(sold, limit - 1),
                        },
                    )

            # Campaign 3: Addis Leather & Urban Apparel Showcase (ACTIVE)
            deal3, _ = Deal.objects.get_or_create(
                name="Addis Leather & Urban Apparel Showcase",
                defaults={
                    "description": "Genuine Ethiopian artisan leather goods, casual summer wear, and everyday essentials at unbeatable seasonal promotional pricing.",
                    "start_date": now - timedelta(days=3),
                    "end_date": now + timedelta(days=15),
                    "status": Deal.DealStatus.ACTIVE,
                    "is_featured": False,
                    "created_by": admin_user,
                },
            )
            deal3.status = Deal.DealStatus.ACTIVE
            deal3.is_featured = False
            deal3.start_date = now - timedelta(days=3)
            deal3.end_date = now + timedelta(days=15)
            deal3.save()

            deal3_keywords = [
                ("Executive Briefcase", Decimal("0.75"), 20, 7),
                ("Leather Tote", Decimal("0.74"), 25, 9),
                ("Chino", Decimal("0.70"), 35, 12),
                ("Dress", Decimal("0.72"), 30, 8),
                ("Sweatshirt", Decimal("0.75"), 40, 14),
            ]

            for kw, discount_factor, limit, sold in deal3_keywords:
                var = find_variant(kw, used_variant_ids)
                if var:
                    used_variant_ids.add(var.id)
                    discounted = (var.price * discount_factor).quantize(Decimal("0.01"))
                    if discounted >= var.price:
                        discounted = var.price - Decimal("10.00")
                    if discounted <= Decimal("0.00"):
                        discounted = Decimal("1.00")
                    DealItem.objects.update_or_create(
                        deal=deal3,
                        variant=var,
                        defaults={
                            "deal_price": discounted,
                            "quantity_limit": limit,
                            "quantity_sold": min(sold, limit - 1),
                        },
                    )

            # Campaign 4: Upcoming New Year Super Savings (SCHEDULED)
            deal4, _ = Deal.objects.get_or_create(
                name="Upcoming Holiday Super Savings Sneak Peek",
                defaults={
                    "description": "Preview of upcoming high-value deals starting next week. Bookmark and save to your wishlist early!",
                    "start_date": now + timedelta(days=5),
                    "end_date": now + timedelta(days=20),
                    "status": Deal.DealStatus.SCHEDULED,
                    "is_featured": True,
                    "created_by": admin_user,
                },
            )
            deal4.status = Deal.DealStatus.SCHEDULED
            deal4.is_featured = True
            deal4.start_date = now + timedelta(days=5)
            deal4.end_date = now + timedelta(days=20)
            deal4.save()

            deal4_keywords = [
                ("Samsung Galaxy", Decimal("0.85"), 15, 0),
                ("Sony WF", Decimal("0.80"), 25, 0),
                ("Teff", Decimal("0.75"), 50, 0),
            ]

            for kw, discount_factor, limit, sold in deal4_keywords:
                var = find_variant(kw, used_variant_ids)
                if var:
                    used_variant_ids.add(var.id)
                    discounted = (var.price * discount_factor).quantize(Decimal("0.01"))
                    if discounted >= var.price:
                        discounted = var.price - Decimal("10.00")
                    if discounted <= Decimal("0.00"):
                        discounted = Decimal("1.00")
                    DealItem.objects.update_or_create(
                        deal=deal4,
                        variant=var,
                        defaults={
                            "deal_price": discounted,
                            "quantity_limit": limit,
                            "quantity_sold": 0,
                        },
                    )

        self.stdout.write(self.style.SUCCESS("Successfully seeded deals and flash sales!"))
