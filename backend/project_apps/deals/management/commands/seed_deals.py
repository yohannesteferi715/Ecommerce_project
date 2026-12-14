"""
Seed promotional deals, flash sales campaigns, and active product discount windows.

Usage:
    python manage.py seed_deals [--months 6] [--days N] [--skip-discounts] [--reset]
"""

from __future__ import annotations

import calendar
from datetime import datetime, timedelta
from decimal import Decimal

from django.contrib.auth import get_user_model
from django.core.management.base import BaseCommand
from django.db import transaction
from django.db.models import F, Q
from django.utils import timezone

from project_apps.deals.models import Deal, DealItem
from project_apps.products.models import Product, ProductVariant

User = get_user_model()


def add_months(dt: datetime, months: int) -> datetime:
    """Shift a timezone-aware datetime forward by calendar months, clamping month-end days."""
    zero_based_month = dt.month - 1 + months
    target_year = dt.year + zero_based_month // 12
    target_month = zero_based_month % 12 + 1
    max_day = calendar.monthrange(target_year, target_month)[1]
    return dt.replace(year=target_year, month=target_month, day=min(dt.day, max_day))


def compute_end_date(anchor: datetime, *, months: int, days: int | None) -> datetime:
    if days is not None:
        return anchor + timedelta(days=days)
    return add_months(anchor, months)


CAMPAIGN_SPECS = [
    {
        "name": "Ethiopian Holiday & Meskel Mega Sale",
        "description": (
            "Celebrate the festive season with up to 35% off authentic handcrafted Habesha Kemis, "
            "four-fold Gabi blankets, Jebena Buna ceremony sets, and genuine Anbessa leather chukka boots."
        ),
        "status": Deal.DealStatus.ACTIVE,
        "is_featured": True,
        "start_offset_days": -1,
        "items": [
            ("Kemis", Decimal("0.70"), 45, 6),
            ("Shema", Decimal("0.75"), 50, 8),
            ("Anbessa", Decimal("0.72"), 35, 5),
            ("Gabi", Decimal("0.75"), 60, 11),
            ("Buna", Decimal("0.65"), 75, 14),
            ("Jebena", Decimal("0.70"), 55, 9),
        ],
    },
    {
        "name": "Tech Flash Deals & Electronics Blowout",
        "description": (
            "Extended 6-month savings on 4K UHD smart TVs, Sony noise-canceling headphones, "
            "fast GaN chargers, and flagship smartphones."
        ),
        "status": Deal.DealStatus.ACTIVE,
        "is_featured": True,
        "start_offset_days": -1,
        "items": [
            ("Sony WH", Decimal("0.80"), 30, 4),
            ("Awash 55", Decimal("0.82"), 25, 3),
            ("iPhone", Decimal("0.90"), 20, 5),
            ("PowerCore", Decimal("0.70"), 60, 15),
            ("GaN", Decimal("0.72"), 70, 18),
            ("100W USB", Decimal("0.68"), 100, 26),
        ],
    },
    {
        "name": "Addis Leather & Urban Apparel Showcase",
        "description": (
            "Genuine Ethiopian artisan leather goods, breathable linen dresses, and everyday essentials "
            "at seasonal promotional pricing."
        ),
        "status": Deal.DealStatus.ACTIVE,
        "is_featured": False,
        "start_offset_days": -1,
        "items": [
            ("Executive Briefcase", Decimal("0.75"), 30, 7),
            ("Leather Tote", Decimal("0.74"), 35, 9),
            ("Chino", Decimal("0.70"), 45, 12),
            ("Dress", Decimal("0.72"), 40, 8),
            ("Sweatshirt", Decimal("0.75"), 55, 14),
        ],
    },
    {
        "name": "Home, Artisan Coffee & Wellness Deals",
        "description": (
            "Special multi-month bundles across Ethiopian highland white honey, cold-pressed black seed oil, "
            "traditional cini cups, heavy-bottom cookware, and cotton bedding."
        ),
        "status": Deal.DealStatus.ACTIVE,
        "is_featured": False,
        "start_offset_days": -1,
        "items": [
            ("Cooking Pot", Decimal("0.78"), 35, 4),
            ("Cini", Decimal("0.74"), 60, 9),
            ("White Honey", Decimal("0.80"), 75, 12),
            ("Black Seed Oil", Decimal("0.76"), 80, 10),
            ("Duvet", Decimal("0.75"), 40, 6),
        ],
    },
    {
        "name": "Upcoming Holiday Super Savings Sneak Peek",
        "description": (
            "Preview of upcoming high-value seasonal deals starting next week across smartphones, audio, "
            "and pantry staples."
        ),
        "status": Deal.DealStatus.SCHEDULED,
        "is_featured": True,
        "start_offset_days": 5,
        "items": [
            ("Samsung Galaxy", Decimal("0.85"), 30, 0),
            ("Sony WF", Decimal("0.80"), 40, 0),
            ("Teff", Decimal("0.75"), 80, 0),
        ],
    },
]


class Command(BaseCommand):
    help = "Seed 6-month promotional deals, flash sales, and product variant discount windows."

    def add_arguments(self, parser):
        parser.add_argument(
            "--reset",
            action="store_true",
            help="Wipe existing deals before re-seeding.",
        )
        parser.add_argument(
            "--months",
            type=int,
            default=6,
            help="Duration in calendar months for deals and variant discounts (default: 6).",
        )
        parser.add_argument(
            "--days",
            type=int,
            default=None,
            help="Optional exact duration in days instead of calendar months.",
        )
        parser.add_argument(
            "--skip-discounts",
            action="store_true",
            help="Only update Deal campaigns and leave ProductVariant discount windows unchanged.",
        )

    def _find_available_variant(self, keyword: str, exclude_variant_ids: set[int]) -> ProductVariant | None:
        products = Product.objects.filter(is_active=True).filter(
            Q(name__icontains=keyword) | Q(slug__icontains=keyword)
        )
        for prod in products:
            for var in prod.variants.filter(is_active=True, stock__gt=0):
                if var.id not in exclude_variant_ids:
                    return var
        return None

    def _calculate_deal_price(self, regular_price: Decimal, discount_factor: Decimal) -> Decimal:
        discounted = (regular_price * discount_factor).quantize(Decimal("0.01"))
        if discounted >= regular_price:
            discounted = regular_price - Decimal("10.00")
        return max(discounted, Decimal("1.00"))

    def handle(self, *args, **options):
        reset = options.get("reset", False)
        months = max(1, options.get("months", 6))
        days = options.get("days")
        if days is not None and days < 1:
            days = 1
        skip_discounts = options.get("skip_discounts", False)

        now = timezone.now()
        admin_user = (
            User.objects.filter(is_superuser=True).first()
            or User.objects.filter(is_staff=True).first()
        )

        with transaction.atomic():
            if reset:
                self.stdout.write("Deleting existing deals...")
                DealItem.objects.all().delete()
                Deal.objects.all().delete()

            campaign_names = [spec["name"] for spec in CAMPAIGN_SPECS]
            # Avoid colliding with any custom unrelated overlapping deals in the database
            used_variant_ids = set(
                DealItem.objects.filter(
                    deal__status__in=[Deal.DealStatus.SCHEDULED, Deal.DealStatus.ACTIVE],
                    deal__end_date__gt=now,
                )
                .exclude(deal__name__in=campaign_names)
                .values_list("variant_id", flat=True)
            )

            seeded_deals = 0
            seeded_items = 0

            for spec in CAMPAIGN_SPECS:
                start_date = now + timedelta(days=spec["start_offset_days"])
                # Anchor active deal end_date to `now + duration` so all active deals expire cleanly at +6 months
                end_anchor = now if spec["start_offset_days"] <= 0 else start_date
                end_date = compute_end_date(end_anchor, months=months, days=days)

                deal, _ = Deal.objects.update_or_create(
                    name=spec["name"],
                    defaults={
                        "description": spec["description"],
                        "start_date": start_date,
                        "end_date": end_date,
                        "status": spec["status"],
                        "is_featured": spec["is_featured"],
                        "created_by": admin_user,
                    },
                )
                seeded_deals += 1

                # Reserve items already attached to this deal if needed, keeping existing items aligned
                for kw, discount_factor, limit, sold in spec["items"]:
                    existing_item = deal.items.filter(
                        Q(variant__product__name__icontains=kw)
                        | Q(variant__product__slug__icontains=kw)
                    ).select_related("variant").first()

                    if existing_item and existing_item.variant_id not in used_variant_ids:
                        var = existing_item.variant
                    else:
                        var = self._find_available_variant(kw, used_variant_ids)

                    if not var:
                        continue

                    used_variant_ids.add(var.id)
                    deal_price = self._calculate_deal_price(var.price, discount_factor)
                    DealItem.objects.update_or_create(
                        deal=deal,
                        variant=var,
                        defaults={
                            "deal_price": deal_price,
                            "quantity_limit": limit,
                            "quantity_sold": min(sold, max(0, limit - 1)),
                        },
                    )
                    seeded_items += 1

            refreshed_discounts = 0
            if not skip_discounts:
                discount_start = now - timedelta(days=1)
                discount_end = compute_end_date(now, months=months, days=days)
                refreshed_discounts = ProductVariant.objects.filter(
                    is_active=True,
                    discount_price__isnull=False,
                    discount_price__gt=Decimal("0.00"),
                    discount_price__lt=F("price"),
                ).update(
                    discount_start=discount_start,
                    discount_end=discount_end,
                )

        window_desc = f"{days} days" if days is not None else f"{months} months"
        self.stdout.write(
            self.style.SUCCESS(
                f"Successfully seeded {seeded_deals} deal campaigns ({seeded_items} deal items) "
                f"and refreshed {refreshed_discounts} variant discounts for {window_desc}."
            )
        )
