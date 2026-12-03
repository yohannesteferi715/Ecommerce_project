"""
Centralized Pricing Resolution Service
======================================
Enforces the core business rule:
  1. Regular ProductVariant price is the base price.
  2. Existing ProductVariant discount applies when no Deal Sale is applicable.
  3. When a valid Deal Sale applies to a variant, the Deal Sale price OVERRIDES
     the existing variant discount.
  4. Never stack the two discounts.
  5. When the Deal Sale expires, is cancelled, or is otherwise invalid, the
     existing variant discount becomes applicable again.
  6. Deal Sale has absolute priority whenever eligible (no lowest-price-wins).

Used across Catalog, Cart, Checkout, Order Creation, and Deals APIs.
"""

from __future__ import annotations

from dataclasses import dataclass
from decimal import Decimal, ROUND_HALF_UP
from typing import Optional

from django.utils import timezone

MONEY_QUANT = Decimal("0.01")
ZERO = Decimal("0.00")


def quantize_money(amount: Decimal | float | int | str) -> Decimal:
    """Round a value to two decimal places using ROUND_HALF_UP."""
    if not isinstance(amount, Decimal):
        amount = Decimal(str(amount))
    return amount.quantize(MONEY_QUANT, rounding=ROUND_HALF_UP)


@dataclass(frozen=True)
class ResolvedPrice:
    regular_price: Decimal
    existing_variant_discount_price: Optional[Decimal]
    deal_price: Optional[Decimal]
    final_price: Decimal
    applied_promotion: str  # "deal" | "variant_discount" | "regular"
    discount_percentage: Decimal
    deal_id: Optional[int]
    deal_name: Optional[str]
    deal_item_id: Optional[int]
    remaining_deal_quantity: Optional[int]

    def to_dict(self) -> dict:
        return {
            "regular_price": str(self.regular_price),
            "existing_variant_discount_price": str(self.existing_variant_discount_price) if self.existing_variant_discount_price is not None else None,
            "deal_price": str(self.deal_price) if self.deal_price is not None else None,
            "final_price": str(self.final_price),
            "applied_promotion": self.applied_promotion,
            "discount_percentage": float(self.discount_percentage),
            "deal_id": self.deal_id,
            "deal_name": self.deal_name,
            "deal_item_id": self.deal_item_id,
            "remaining_deal_quantity": self.remaining_deal_quantity,
        }


def _calculate_discount_percentage(base_price: Decimal, discounted_price: Decimal) -> Decimal:
    if base_price <= ZERO:
        return ZERO
    if discounted_price >= base_price:
        return ZERO
    pct = ((base_price - discounted_price) / base_price) * Decimal("100")
    return quantize_money(pct)


def get_active_deal_items_prefetch(relation_path: str = "deal_items", to_attr: str = "_prefetched_active_deal_items", *, now=None):
    """Build a Prefetch for active/scheduled non-expired DealItems to eliminate N+1 deal lookups."""
    from django.db.models import Prefetch
    from project_apps.deals.models import Deal, DealItem

    now = now or timezone.now()
    qs = (
        DealItem.objects.select_related("deal")
        .filter(
            deal__status__in=[Deal.DealStatus.SCHEDULED, Deal.DealStatus.ACTIVE],
            deal__start_date__lte=now,
            deal__end_date__gte=now,
        )
        .order_by("-deal__created_at")
    )
    return Prefetch(relation_path, queryset=qs, to_attr=to_attr)


def find_active_deal_item_for_variant(variant, *, now=None, quantity_needed: int = 1):
    """
    Search for a valid, active, non-cancelled DealItem for *variant*.
    Respects:
      - deal not cancelled and not draft
      - deal.start_date <= now <= deal.end_date
      - quantity limit: if set, quantity_sold + quantity_needed <= quantity_limit
    """
    from project_apps.deals.models import Deal, DealItem

    now = now or timezone.now()

    prefetched = getattr(variant, "_prefetched_active_deal_items", None)
    if prefetched is not None:
        deal_items = prefetched
    else:
        deal_items = (
            DealItem.objects.select_related("deal")
            .filter(
                variant_id=variant.pk if hasattr(variant, 'pk') else variant.id,
                deal__status__in=[Deal.DealStatus.SCHEDULED, Deal.DealStatus.ACTIVE],
                deal__start_date__lte=now,
                deal__end_date__gte=now,
            )
            .order_by("-deal__created_at")
        )

    for item in deal_items:
        # Check cancellation & dynamic time
        if item.deal.status == Deal.DealStatus.CANCELLED:
            continue
        if not (item.deal.start_date <= now <= item.deal.end_date):
            continue
        # Check quota limit if configured
        if item.quantity_limit is not None:
            available_deal_quota = item.quantity_limit - item.quantity_sold
            if available_deal_quota < quantity_needed:
                continue
        return item

    return None


def resolve_variant_price(variant, *, now=None, quantity_needed: int = 1) -> ResolvedPrice:
    """
    Authoritative pricing resolver for a single ProductVariant.

    Order of priority:
      1. Eligible active Deal Sale price (OVERRIDE).
      2. Existing variant discount price (if within active discount window).
      3. Regular variant price.
    """
    now = now or timezone.now()
    regular_price = quantize_money(variant.price)

    # Check existing variant discount window
    has_variant_discount = (
        variant.discount_price is not None
        and variant.discount_start is not None
        and variant.discount_end is not None
        and variant.discount_start <= now <= variant.discount_end
    )
    variant_discount_price = quantize_money(variant.discount_price) if has_variant_discount else None

    # Step 1: Check Deal Sale
    deal_item = find_active_deal_item_for_variant(variant, now=now, quantity_needed=quantity_needed)
    if deal_item is not None:
        deal_price = quantize_money(deal_item.deal_price)
        pct = _calculate_discount_percentage(regular_price, deal_price)
        rem_qty = deal_item.remaining_quantity

        return ResolvedPrice(
            regular_price=regular_price,
            existing_variant_discount_price=variant_discount_price,
            deal_price=deal_price,
            final_price=deal_price,
            applied_promotion="deal",
            discount_percentage=pct,
            deal_id=deal_item.deal_id,
            deal_name=deal_item.deal.name,
            deal_item_id=deal_item.id,
            remaining_deal_quantity=rem_qty,
        )

    # Step 2: Check Existing Variant Discount
    if variant_discount_price is not None:
        pct = _calculate_discount_percentage(regular_price, variant_discount_price)
        return ResolvedPrice(
            regular_price=regular_price,
            existing_variant_discount_price=variant_discount_price,
            deal_price=None,
            final_price=variant_discount_price,
            applied_promotion="variant_discount",
            discount_percentage=pct,
            deal_id=None,
            deal_name=None,
            deal_item_id=None,
            remaining_deal_quantity=None,
        )

    # Step 3: Regular Base Price
    return ResolvedPrice(
        regular_price=regular_price,
        existing_variant_discount_price=None,
        deal_price=None,
        final_price=regular_price,
        applied_promotion="regular",
        discount_percentage=ZERO,
        deal_id=None,
        deal_name=None,
        deal_item_id=None,
        remaining_deal_quantity=None,
    )
