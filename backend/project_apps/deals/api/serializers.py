"""
Deals API Serializers
=====================
Public serializers for customer-facing deals and administrative serializers
for staff deal campaign management.
"""

from __future__ import annotations

from decimal import Decimal
from django.utils import timezone
from rest_framework import serializers

from project_apps.deals.models import Deal, DealItem
from project_apps.products.models import ProductVariant, ProductImage
from project_apps.deals.pricing import quantize_money


class VariantDealSummarySerializer(serializers.ModelSerializer):
    """
    Summary of a ProductVariant participating in a deal.
    """
    product_id = serializers.IntegerField(source="product.id", read_only=True)
    product_name = serializers.CharField(source="product.name", read_only=True)
    product_slug = serializers.CharField(source="product.slug", read_only=True)
    regular_price = serializers.DecimalField(source="price", max_digits=12, decimal_places=2, read_only=True)
    existing_discount_price = serializers.DecimalField(
        source="discount_price", max_digits=12, decimal_places=2, read_only=True, allow_null=True
    )
    image_url = serializers.SerializerMethodField()
    attributes_summary = serializers.SerializerMethodField()

    class Meta:
        model = ProductVariant
        fields = [
            "id",
            "sku",
            "product_id",
            "product_name",
            "product_slug",
            "regular_price",
            "existing_discount_price",
            "stock",
            "is_active",
            "image_url",
            "attributes_summary",
        ]

    def get_image_url(self, obj: ProductVariant) -> str | None:
        # Use prefetched images when available to avoid N+1 image queries
        variant_imgs = list(obj.images.all())
        if variant_imgs and variant_imgs[0].image:
            return variant_imgs[0].image.url
        if getattr(obj.product, 'featured_image', None) and obj.product.featured_image:
            return obj.product.featured_image.url
        product_imgs = list(obj.product.images.all())
        featured = next((img for img in product_imgs if img.is_featured and img.image), None)
        if featured:
            return featured.image.url
        first_img = next((img for img in product_imgs if img.image), None)
        if first_img:
            return first_img.image.url
        return None

    def get_attributes_summary(self, obj: ProductVariant) -> list[dict]:
        return [
            {
                "attribute": va.attribute.name,
                "value": va.value.value,
            }
            for va in obj.variant_attributes.all()
        ]


class DealItemPublicSerializer(serializers.ModelSerializer):
    variant = VariantDealSummarySerializer(read_only=True)
    remaining_quantity = serializers.IntegerField(read_only=True)
    is_sold_out = serializers.BooleanField(read_only=True)
    is_available = serializers.SerializerMethodField()
    discount_percentage = serializers.SerializerMethodField()

    class Meta:
        model = DealItem
        fields = [
            "id",
            "deal_id",
            "variant_id",
            "variant",
            "deal_price",
            "quantity_limit",
            "quantity_sold",
            "remaining_quantity",
            "discount_percentage",
            "is_sold_out",
            "is_available",
            "created_at",
        ]
        read_only_fields = fields

    def get_discount_percentage(self, obj: DealItem) -> float:
        if obj.variant and obj.variant.price > Decimal("0.00") and obj.deal_price < obj.variant.price:
            pct = ((obj.variant.price - obj.deal_price) / obj.variant.price) * Decimal("100")
            return float(quantize_money(pct))
        return 0.0

    def get_is_available(self, obj: DealItem) -> bool:
        if not obj.variant.is_active or not obj.variant.product.is_active:
            return False
        if obj.variant.stock <= 0:
            return False
        if obj.quantity_limit is not None and obj.quantity_sold >= obj.quantity_limit:
            return False
        return True


class DealPublicListSerializer(serializers.ModelSerializer):
    dynamic_status = serializers.CharField(read_only=True)
    item_count = serializers.IntegerField(read_only=True)
    sample_items = serializers.SerializerMethodField()

    class Meta:
        model = Deal
        fields = [
            "id",
            "name",
            "description",
            "start_date",
            "end_date",
            "dynamic_status",
            "is_featured",
            "item_count",
            "sample_items",
            "created_at",
        ]

    def _item_matches_search(self, item: DealItem, query: str) -> bool:
        variant = item.variant
        product = variant.product
        category = getattr(product, "category", None)
        fields = (
            product.name or "",
            category.name if category else "",
            variant.sku or "",
        )
        return any(query in field.lower() for field in fields)

    def get_sample_items(self, obj: Deal) -> list[dict]:
        # Slice prefetched items list in Python instead of issuing a new query per deal
        items = list(obj.items.all())
        request = self.context.get("request")
        search = (request.query_params.get("search") or "").strip().lower() if request else ""

        if search:
            matching_items = [item for item in items if self._item_matches_search(item, search)]
            # When search matches specific products/SKUs, surface those matching items directly
            selected = matching_items if matching_items else items
        else:
            selected = items[:4]

        return DealItemPublicSerializer(selected, many=True, context=self.context).data


class DealPublicDetailSerializer(serializers.ModelSerializer):
    dynamic_status = serializers.CharField(read_only=True)
    item_count = serializers.IntegerField(read_only=True)
    items = DealItemPublicSerializer(many=True, read_only=True)

    class Meta:
        model = Deal
        fields = [
            "id",
            "name",
            "description",
            "start_date",
            "end_date",
            "dynamic_status",
            "is_featured",
            "item_count",
            "items",
            "created_at",
            "updated_at",
        ]


# -----------------------------------------------------------------------------
# Admin Serializers
# -----------------------------------------------------------------------------

class AdminDealItemSerializer(serializers.ModelSerializer):
    variant = VariantDealSummarySerializer(read_only=True)
    remaining_quantity = serializers.IntegerField(read_only=True)
    is_sold_out = serializers.BooleanField(read_only=True)
    discount_percentage = serializers.SerializerMethodField()

    class Meta:
        model = DealItem
        fields = [
            "id",
            "deal_id",
            "variant_id",
            "variant",
            "deal_price",
            "quantity_limit",
            "quantity_sold",
            "remaining_quantity",
            "discount_percentage",
            "is_sold_out",
            "created_at",
            "updated_at",
        ]
        read_only_fields = ["id", "deal_id", "quantity_sold", "remaining_quantity", "created_at", "updated_at"]

    def get_discount_percentage(self, obj: DealItem) -> float:
        if obj.variant and obj.variant.price > Decimal("0.00") and obj.deal_price < obj.variant.price:
            pct = ((obj.variant.price - obj.deal_price) / obj.variant.price) * Decimal("100")
            return float(quantize_money(pct))
        return 0.0


class AdminDealItemCreateUpdateSerializer(serializers.ModelSerializer):
    variant_id = serializers.IntegerField(required=False)
    deal_price = serializers.DecimalField(max_digits=12, decimal_places=2, min_value=Decimal("0.01"))
    quantity_limit = serializers.IntegerField(required=False, allow_null=True, min_value=1)

    class Meta:
        model = DealItem
        fields = [
            "id",
            "variant_id",
            "deal_price",
            "quantity_limit",
        ]

    def validate_variant_id(self, value):
        try:
            variant = ProductVariant.objects.select_related("product").get(pk=value)
        except ProductVariant.DoesNotExist:
            raise serializers.ValidationError("Variant does not exist.")
        if not variant.is_active or not variant.product.is_active:
            raise serializers.ValidationError("Variant is inactive.")
        return value

    def validate(self, attrs):
        variant_id = attrs.get("variant_id")
        if not variant_id and self.instance:
            variant = self.instance.variant
        elif variant_id:
            variant = ProductVariant.objects.get(pk=variant_id)
        else:
            raise serializers.ValidationError({"variant_id": "variant_id is required."})

        deal = self.context.get("deal") or (self.instance.deal if self.instance else None)
        if not deal:
            raise serializers.ValidationError("Deal context is required.")

        deal_price = attrs.get("deal_price")
        if deal_price is not None:
            if deal_price >= variant.price:
                raise serializers.ValidationError({
                    "deal_price": f"Deal price ({deal_price}) must be strictly less than variant regular price ({variant.price})."
                })

        # Overlapping campaign check if deal is scheduled/active
        if deal.status in [Deal.DealStatus.SCHEDULED, Deal.DealStatus.ACTIVE]:
            competing = DealItem.objects.filter(
                variant=variant,
                deal__status__in=[Deal.DealStatus.SCHEDULED, Deal.DealStatus.ACTIVE],
                deal__start_date__lt=deal.end_date,
                deal__end_date__gt=deal.start_date,
            ).exclude(deal=deal)
            if competing.exists():
                competing_deal = competing.select_related("deal").first().deal
                raise serializers.ValidationError({
                    "variant_id": f"Variant '{variant.sku}' is already in overlapping deal '{competing_deal.name}' ({competing_deal.start_date} to {competing_deal.end_date})."
                })

        # Check unique constraint within this deal
        if not self.instance:
            if DealItem.objects.filter(deal=deal, variant=variant).exists():
                raise serializers.ValidationError({
                    "variant_id": f"Variant '{variant.sku}' is already part of this deal."
                })

        attrs["variant"] = variant
        return attrs


class AdminDealListSerializer(serializers.ModelSerializer):
    dynamic_status = serializers.CharField(read_only=True)
    item_count = serializers.IntegerField(read_only=True)
    total_sold = serializers.IntegerField(read_only=True)
    created_by_email = serializers.CharField(source="created_by.email", read_only=True, allow_null=True)

    class Meta:
        model = Deal
        fields = [
            "id",
            "name",
            "description",
            "start_date",
            "end_date",
            "status",
            "dynamic_status",
            "is_featured",
            "item_count",
            "total_sold",
            "created_by_email",
            "created_at",
            "updated_at",
        ]


class AdminDealDetailSerializer(serializers.ModelSerializer):
    dynamic_status = serializers.CharField(read_only=True)
    item_count = serializers.IntegerField(read_only=True)
    total_sold = serializers.IntegerField(read_only=True)
    items = AdminDealItemSerializer(many=True, read_only=True)
    created_by_email = serializers.CharField(source="created_by.email", read_only=True, allow_null=True)

    class Meta:
        model = Deal
        fields = [
            "id",
            "name",
            "description",
            "start_date",
            "end_date",
            "status",
            "dynamic_status",
            "is_featured",
            "item_count",
            "total_sold",
            "items",
            "created_by_email",
            "created_at",
            "updated_at",
        ]


class AdminDealCreateUpdateSerializer(serializers.ModelSerializer):
    class Meta:
        model = Deal
        fields = [
            "id",
            "name",
            "description",
            "start_date",
            "end_date",
            "status",
            "is_featured",
        ]

    def validate(self, attrs):
        start_date = attrs.get("start_date") or (self.instance.start_date if self.instance else None)
        end_date = attrs.get("end_date") or (self.instance.end_date if self.instance else None)

        if start_date and end_date and end_date <= start_date:
            raise serializers.ValidationError({
                "end_date": "End date must be strictly after start date."
            })

        # Cannot edit a cancelled deal
        if self.instance and self.instance.status == Deal.DealStatus.CANCELLED:
            new_status = attrs.get("status")
            if new_status and new_status != Deal.DealStatus.CANCELLED:
                raise serializers.ValidationError({
                    "status": "A cancelled campaign cannot be reactivated."
                })

        return attrs
