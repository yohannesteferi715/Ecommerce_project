from __future__ import annotations

from decimal import Decimal
from django.conf import settings
from django.core.exceptions import ValidationError
from django.core.validators import MinValueValidator
from django.db import models
from django.utils import timezone


class Deal(models.Model):
    class DealStatus(models.TextChoices):
        DRAFT = 'DRAFT', 'Draft'
        SCHEDULED = 'SCHEDULED', 'Scheduled'
        ACTIVE = 'ACTIVE', 'Active'
        ENDED = 'ENDED', 'Ended'
        CANCELLED = 'CANCELLED', 'Cancelled'

    name = models.CharField(max_length=255)
    description = models.TextField(blank=True, default='')
    start_date = models.DateTimeField(db_index=True)
    end_date = models.DateTimeField(db_index=True)
    status = models.CharField(
        max_length=20,
        choices=DealStatus.choices,
        default=DealStatus.DRAFT,
        db_index=True,
    )
    is_featured = models.BooleanField(default=False, db_index=True)
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='created_deals',
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['-created_at']
        constraints = [
            models.CheckConstraint(
                check=models.Q(end_date__gt=models.F('start_date')),
                name='deal_end_date_after_start_date',
            ),
        ]
        indexes = [
            models.Index(fields=['status', 'start_date', 'end_date']),
            models.Index(fields=['is_featured', 'status']),
        ]

    def __str__(self) -> str:
        return f"{self.name} [{self.status}]"

    def clean(self) -> None:
        super().clean()
        if self.start_date and self.end_date and self.end_date <= self.start_date:
            raise ValidationError({'end_date': 'End date/time must be strictly after start date/time.'})

    def is_currently_active(self, now=None) -> bool:
        """
        Dynamically validates time eligibility.
        A campaign is applicable only when:
          - Not cancelled
          - Not a draft
          - start_date <= now <= end_date
        """
        if self.status == self.DealStatus.CANCELLED or self.status == self.DealStatus.DRAFT:
            return False
        now = now or timezone.now()
        return self.start_date <= now <= self.end_date

    @property
    def dynamic_status(self) -> str:
        """Dynamic runtime status based on timezone-aware time."""
        if self.status == self.DealStatus.CANCELLED:
            return self.DealStatus.CANCELLED
        if self.status == self.DealStatus.DRAFT:
            return self.DealStatus.DRAFT
        now = timezone.now()
        if now < self.start_date:
            return self.DealStatus.SCHEDULED
        if self.start_date <= now <= self.end_date:
            return self.DealStatus.ACTIVE
        return self.DealStatus.ENDED


class DealItem(models.Model):
    deal = models.ForeignKey(
        Deal,
        on_delete=models.CASCADE,
        related_name='items',
    )
    variant = models.ForeignKey(
        'products.ProductVariant',
        on_delete=models.PROTECT,
        related_name='deal_items',
    )
    deal_price = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        validators=[MinValueValidator(Decimal('0.01'))],
    )
    quantity_limit = models.PositiveIntegerField(
        null=True,
        blank=True,
        help_text='Maximum units eligible to be purchased at deal price. Null means unlimited up to stock.',
    )
    quantity_sold = models.PositiveIntegerField(default=0)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['created_at']
        constraints = [
            models.UniqueConstraint(
                fields=['deal', 'variant'],
                name='unique_variant_per_deal',
            ),
            models.CheckConstraint(
                check=models.Q(deal_price__gt=0),
                name='deal_item_price_gt_0',
            ),
            models.CheckConstraint(
                check=models.Q(quantity_sold__gte=0),
                name='deal_item_quantity_sold_gte_0',
            ),
        ]
        indexes = [
            models.Index(fields=['variant', 'deal']),
        ]

    def __str__(self) -> str:
        return f"{self.variant.sku} in {self.deal.name} @ {self.deal_price}"

    @property
    def remaining_quantity(self) -> int | None:
        if self.quantity_limit is not None:
            return max(0, self.quantity_limit - self.quantity_sold)
        return None

    @property
    def is_sold_out(self) -> bool:
        if self.quantity_limit is not None:
            return self.quantity_sold >= self.quantity_limit
        return False

    def clean(self) -> None:
        super().clean()
        if self.deal_price is not None:
            if self.deal_price <= Decimal('0.00'):
                raise ValidationError({'deal_price': 'Deal price must be greater than zero.'})
            if hasattr(self, 'variant') and self.variant and self.deal_price >= self.variant.price:
                raise ValidationError({
                    'deal_price': f'Deal price ({self.deal_price}) must be lower than the variant regular price ({self.variant.price}).'
                })

        # Overlapping campaign check for the same variant under single-active-deal-per-variant policy
        if hasattr(self, 'deal') and self.deal and hasattr(self, 'variant') and self.variant:
            deal = self.deal
            # Check deals that are not CANCELLED or DRAFT whose time window overlaps this deal
            overlapping_items = DealItem.objects.filter(
                variant=self.variant,
                deal__status__in=[Deal.DealStatus.SCHEDULED, Deal.DealStatus.ACTIVE],
            ).exclude(deal=deal)

            if deal.start_date and deal.end_date:
                overlapping_items = overlapping_items.filter(
                    deal__start_date__lt=deal.end_date,
                    deal__end_date__gt=deal.start_date,
                )

            if overlapping_items.exists():
                competing_deal = overlapping_items.select_related('deal').first().deal
                raise ValidationError({
                    'variant': f"Variant '{self.variant.sku}' already belongs to overlapping deal '{competing_deal.name}' ({competing_deal.start_date} to {competing_deal.end_date})."
                })
