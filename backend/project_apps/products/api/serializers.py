from django.db.models import Avg
from django.utils import timezone
from django.utils.text import slugify

from rest_framework import serializers

from project_apps.products.services import is_verified_purchase, calculate_product_rating_summary

from project_apps.products.models import (
    Attribute,
    AttributeValue,
    Category,
    Product,
    ProductImage,
    ProductReview,
    ReviewVote,
    ProductVariant,
    ProductVariantAttribute,
    Tag,
    HeroBanner,
    StoreBranding,
)


class CategorySerializer(serializers.ModelSerializer):
    slug = serializers.ReadOnlyField()
    children = serializers.SerializerMethodField()

    class Meta:
        model = Category
        fields = '__all__'

    def create(self, validated_data):
        validated_data['slug'] = slugify(validated_data['name'])
        return super().create(validated_data)

    def update(self, instance, validated_data):
        if 'name' in validated_data and validated_data['name'] != instance.name:
            instance.slug = slugify(validated_data['name'])
        return super().update(instance, validated_data)

    def get_children(self, obj):
        # O3 FIX: removed redundant .exists() call before .all()
        children_qs = obj.children.all()
        if children_qs:
            return CategorySerializer(children_qs, many=True).data
        return []


class TagSerializer(serializers.ModelSerializer):
    class Meta:
        model = Tag
        fields = ['id', 'name', 'slug']
        read_only_fields = ['id']


class AttributeValueSerializer(serializers.ModelSerializer):
    attribute_name = serializers.CharField(source='attribute.name', read_only=True)

    class Meta:
        model = AttributeValue
        fields = ['id', 'attribute', 'attribute_name', 'value', 'is_default',
                  'sort_order', 'created_at', 'updated_at']
        read_only_fields = ['id', 'created_at', 'updated_at']


class AttributeSerializer(serializers.ModelSerializer):
    """Attribute serializer with nested values"""
    values = AttributeValueSerializer(many=True, read_only=True)

    class Meta:
        model = Attribute
        fields = ['id', 'name', 'values', 'created_at', 'updated_at']
        read_only_fields = ['id', 'created_at', 'updated_at']


class ProductVariantAttributeSerializer(serializers.ModelSerializer):
    """Product variant attribute serializer"""
    attribute_name = serializers.CharField(source='attribute.name', read_only=True)
    value_display = serializers.CharField(source='value.value', read_only=True)

    class Meta:
        model = ProductVariantAttribute
        fields = ['id', 'variant', 'attribute', 'attribute_name', 'value', 'value_display']
        read_only_fields = ['id']


class ProductImageSerializer(serializers.ModelSerializer):
    """Product image serializer"""
    # B11 FIX: removed image_url SerializerMethodField that had no corresponding
    # get_image_url() method, which would raise AssertionError at runtime.
    # The 'image' field already provides the URL via Cloudinary storage.

    class Meta:
        model = ProductImage
        fields = ['id', 'product', 'variant', 'image', 'alt_text',
                  'is_featured', 'sort_order']
        read_only_fields = ['id']


class ProductReviewSerializer(serializers.ModelSerializer):
    user_name = serializers.CharField(source='user.full_name', read_only=True)
    product_name = serializers.CharField(source='product.name', read_only=True)
    product_slug = serializers.CharField(source='product.slug', read_only=True)
    verified_purchase = serializers.SerializerMethodField()
    helpful_votes = serializers.SerializerMethodField()
    unhelpful_votes = serializers.SerializerMethodField()
    user_vote = serializers.SerializerMethodField()

    class Meta:
        model = ProductReview
        fields = [
            'id',
            'product',
            'product_name',
            'product_slug',
            'user',
            'user_name',
            'rating',
            'title',
            'comment',
            'status',
            'is_approved',
            'verified_purchase',
            'helpful_votes',
            'unhelpful_votes',
            'user_vote',
            'created_at',
            'updated_at',
        ]
        read_only_fields = [
            'id',
            'user',
            'product',
            'product_name',
            'product_slug',
            'status',
            'is_approved',
            'created_at',
            'updated_at',
        ]

    def get_verified_purchase(self, obj) -> bool:
        if hasattr(obj, 'is_verified'):
            return obj.is_verified
        return is_verified_purchase(obj.user, obj.product)

    def get_helpful_votes(self, obj) -> int:
        if hasattr(obj, 'helpful_count'):
            return obj.helpful_count
        return obj.votes.filter(vote_type=ReviewVote.VoteType.HELPFUL).count()

    def get_unhelpful_votes(self, obj) -> int:
        if hasattr(obj, 'unhelpful_count'):
            return obj.unhelpful_count
        return obj.votes.filter(vote_type=ReviewVote.VoteType.NOT_HELPFUL).count()

    def get_user_vote(self, obj):
        request = self.context.get('request')
        if not request or not request.user.is_authenticated:
            return None
        user_votes_map = self.context.get('user_votes_map')
        if user_votes_map is not None:
            return user_votes_map.get(obj.id)
        vote = obj.votes.filter(user=request.user).first()
        return vote.vote_type if vote else None


class ProductReviewCreateUpdateSerializer(serializers.ModelSerializer):
    rating = serializers.IntegerField(
        min_value=1,
        max_value=5,
        required=True,
        error_messages={
            'min_value': 'Rating must be at least 1 star.',
            'max_value': 'Rating cannot exceed 5 stars.',
            'invalid': 'Rating must be an integer between 1 and 5.',
        },
    )
    title = serializers.CharField(
        min_length=5,
        max_length=120,
        required=True,
        error_messages={
            'min_length': 'Review title must be at least 5 characters.',
            'max_length': 'Review title cannot exceed 120 characters.',
            'blank': 'Review title cannot be empty.',
        },
    )
    comment = serializers.CharField(
        min_length=20,
        max_length=3000,
        required=True,
        error_messages={
            'min_length': 'Review description must be at least 20 characters.',
            'max_length': 'Review description cannot exceed 3000 characters.',
            'blank': 'Review description cannot be empty.',
        },
    )

    class Meta:
        model = ProductReview
        fields = ['rating', 'title', 'comment']

    def validate_title(self, value):
        trimmed = value.strip()
        if len(trimmed) < 5:
            raise serializers.ValidationError("Review title must be at least 5 characters.")
        if len(trimmed) > 120:
            raise serializers.ValidationError("Review title cannot exceed 120 characters.")
        return trimmed

    def validate_comment(self, value):
        trimmed = value.strip()
        if len(trimmed) < 20:
            raise serializers.ValidationError("Review description must be at least 20 characters.")
        if len(trimmed) > 3000:
            raise serializers.ValidationError("Review description cannot exceed 3000 characters.")
        return trimmed

    def validate_rating(self, value):
        if not isinstance(value, int) or value < 1 or value > 5:
            raise serializers.ValidationError("Rating must be an integer between 1 and 5.")
        return value


class ReviewVoteSerializer(serializers.ModelSerializer):
    vote_type = serializers.ChoiceField(
        choices=ReviewVote.VoteType.choices,
        required=True,
    )

    class Meta:
        model = ReviewVote
        fields = ['id', 'review', 'user', 'vote_type', 'created_at', 'updated_at']
        read_only_fields = ['id', 'review', 'user', 'created_at', 'updated_at']


class AdminReviewModerationSerializer(serializers.ModelSerializer):
    status = serializers.ChoiceField(choices=ProductReview.ReviewStatus.choices, required=False)
    is_approved = serializers.BooleanField(required=False)

    class Meta:
        model = ProductReview
        fields = ['status', 'is_approved']

    def validate(self, attrs):
        if 'status' not in attrs and 'is_approved' not in attrs:
            raise serializers.ValidationError("Either 'status' or 'is_approved' must be provided.")
        if 'is_approved' in attrs and 'status' not in attrs:
            attrs['status'] = (
                ProductReview.ReviewStatus.APPROVED
                if attrs['is_approved']
                else ProductReview.ReviewStatus.REJECTED
            )
        elif 'status' in attrs:
            attrs['is_approved'] = (attrs['status'] == ProductReview.ReviewStatus.APPROVED)
        return attrs


class ProductVariantSerializer(serializers.ModelSerializer):
    """Product variant serializer with nested attributes, images, and deal-aware pricing"""
    variant_attributes = ProductVariantAttributeSerializer(many=True, read_only=True)
    images = ProductImageSerializer(many=True, read_only=True)
    current_price = serializers.SerializerMethodField()
    is_on_discount = serializers.SerializerMethodField()
    applied_promotion = serializers.SerializerMethodField()
    deal_info = serializers.SerializerMethodField()
    in_stock = serializers.BooleanField(source='stock', read_only=True)

    class Meta:
        model = ProductVariant
        fields = ['id', 'product', 'sku', 'price', 'discount_price', 'current_price',
                  'is_on_discount', 'applied_promotion', 'deal_info', 'stock', 'in_stock',
                  'weight', 'dimensions', 'is_active', 'variant_attributes', 'images',
                  'discount_start', 'discount_end', 'created_at', 'updated_at']
        read_only_fields = ['id', 'created_at', 'updated_at']

    def _resolve_pricing(self, obj):
        if not hasattr(obj, '_cached_pricing'):
            from project_apps.deals.pricing import resolve_variant_price
            obj._cached_pricing = resolve_variant_price(obj)
        return obj._cached_pricing

    def get_current_price(self, obj):
        """Calculate current price considering Deal Sale priority and active discount window"""
        return str(self._resolve_pricing(obj).final_price)

    def get_is_on_discount(self, obj):
        """Check if variant is currently on promotion (deal sale or variant discount)"""
        return self._resolve_pricing(obj).applied_promotion in ['deal', 'variant_discount']

    def get_applied_promotion(self, obj):
        return self._resolve_pricing(obj).applied_promotion

    def get_deal_info(self, obj):
        pricing = self._resolve_pricing(obj)
        if pricing.applied_promotion == 'deal':
            return {
                'deal_id': pricing.deal_id,
                'deal_name': pricing.deal_name,
                'deal_price': str(pricing.deal_price),
                'discount_percentage': float(pricing.discount_percentage),
                'remaining_deal_quantity': pricing.remaining_deal_quantity,
            }
        return None

    def validate_sku(self, value):
        """Ensure SKU is unique, excluding the current instance on update"""
        qs = ProductVariant.objects.filter(sku=value)
        if self.instance:
            qs = qs.exclude(pk=self.instance.pk)
        if qs.exists():
            raise serializers.ValidationError("SKU must be unique.")
        return value


def _get_current_price_for_variant(variant):
    """
    Helper used by list/detail serializers to compute a variant's effective price.
    Uses centralized resolve_variant_price to guarantee Deal priority.
    """
    from project_apps.deals.pricing import resolve_variant_price
    return resolve_variant_price(variant).final_price


class ProductListSerializer(serializers.ModelSerializer):
    """Lightweight product serializer for list views"""
    category_name = serializers.CharField(source='category.name', read_only=True)
    featured_image_url = serializers.SerializerMethodField()
    # O1 FIX: min/max price computed via SQL aggregation, not Python iteration
    min_price = serializers.SerializerMethodField()
    max_price = serializers.SerializerMethodField()
    original_min_price = serializers.SerializerMethodField()
    discount_percentage = serializers.SerializerMethodField()
    applied_promotion = serializers.SerializerMethodField()
    average_rating = serializers.SerializerMethodField()

    class Meta:
        model = Product
        fields = ['id', 'name', 'slug', 'category', 'category_name', 'is_active',
                  'featured_image_url', 'views_count', 'sales_count', 'min_price',
                  'max_price', 'original_min_price', 'discount_percentage',
                  'applied_promotion', 'average_rating', 'created_at']
        read_only_fields = ['id', 'views_count', 'sales_count', 'created_at']

    def get_featured_image_url(self, obj):
        if obj.featured_image:
            request = self.context.get('request')
            if request:
                return request.build_absolute_uri(obj.featured_image.url)
            return obj.featured_image.url
        return None

    def _get_pricing_summary(self, obj):
        """Compute price bounds and best active promotional discount once per product."""
        if not hasattr(obj, '_cached_pricing_summary'):
            variants = getattr(obj, '_prefetched_active_variants', None)
            if variants is None:
                variants = list(obj.variants.filter(is_active=True))
            if not variants:
                obj._cached_pricing_summary = {
                    'min_price': None,
                    'max_price': None,
                    'original_min_price': None,
                    'discount_percentage': 0.0,
                    'applied_promotion': 'regular',
                }
            else:
                from project_apps.deals.pricing import resolve_variant_price
                resolved = [resolve_variant_price(v) for v in variants]
                final_prices = [r.final_price for r in resolved]
                min_resolved = min(resolved, key=lambda r: r.final_price)
                best_promo = max(resolved, key=lambda r: float(r.discount_percentage))
                obj._cached_pricing_summary = {
                    'min_price': min(final_prices),
                    'max_price': max(final_prices),
                    'original_min_price': (
                        str(min_resolved.regular_price)
                        if min_resolved.final_price < min_resolved.regular_price
                        else None
                    ),
                    'discount_percentage': float(best_promo.discount_percentage),
                    'applied_promotion': best_promo.applied_promotion,
                }
        return obj._cached_pricing_summary

    def get_min_price(self, obj):
        """Minimum price among active variants, accounting for current discounts"""
        return self._get_pricing_summary(obj)['min_price']

    def get_max_price(self, obj):
        """Maximum price among active variants, accounting for current discounts"""
        return self._get_pricing_summary(obj)['max_price']

    def get_original_min_price(self, obj):
        """Original regular price for the lowest-priced active variant when discounted"""
        return self._get_pricing_summary(obj)['original_min_price']

    def get_discount_percentage(self, obj):
        """Highest active discount percentage across active variants"""
        return self._get_pricing_summary(obj)['discount_percentage']

    def get_applied_promotion(self, obj):
        """Active promotion source ('deal', 'variant_discount', or 'regular')"""
        return self._get_pricing_summary(obj)['applied_promotion']

    def get_average_rating(self, obj):
        """Average rating from approved reviews, computed in SQL"""
        if hasattr(obj, 'avg_approved_rating'):
            avg = obj.avg_approved_rating
            return round(float(avg), 1) if avg is not None else None
        result = obj.reviews.filter(is_approved=True).aggregate(avg=Avg('rating'))
        avg = result['avg']
        return round(avg, 1) if avg is not None else None


class ProductDetailSerializer(serializers.ModelSerializer):
    """Detailed product serializer for single product views"""
    category_detail = CategorySerializer(source='category', read_only=True)
    tags_detail = TagSerializer(source='tags', many=True, read_only=True)
    variants = ProductVariantSerializer(many=True, read_only=True)
    images = ProductImageSerializer(many=True, read_only=True)
    reviews = serializers.SerializerMethodField()
    average_rating = serializers.SerializerMethodField()
    total_reviews = serializers.SerializerMethodField()
    featured_image_url = serializers.SerializerMethodField()

    class Meta:
        model = Product
        fields = ['id', 'name', 'slug', 'description', 'category', 'category_detail',
                  'is_active', 'featured_image', 'featured_image_url', 'views_count',
                  'sales_count', 'tags', 'tags_detail', 'variants', 'images',
                  'reviews', 'average_rating', 'total_reviews', 'created_at', 'updated_at']
        read_only_fields = ['id', 'views_count', 'sales_count', 'created_at', 'updated_at']

    def get_featured_image_url(self, obj):
        if obj.featured_image:
            request = self.context.get('request')
            if request:
                return request.build_absolute_uri(obj.featured_image.url)
            return obj.featured_image.url
        return None

    def _get_approved_reviews(self, obj):
        if not hasattr(obj, '_cached_approved_reviews'):
            prefetched = getattr(obj, '_prefetched_approved_reviews', None)
            obj._cached_approved_reviews = (
                list(prefetched)
                if prefetched is not None
                else list(obj.reviews.filter(is_approved=True).select_related('user', 'product'))
            )
        return obj._cached_approved_reviews

    def get_reviews(self, obj):
        """Return approved reviews"""
        reviews = self._get_approved_reviews(obj)
        return ProductReviewSerializer(reviews, many=True, context=self.context).data

    def get_average_rating(self, obj):
        """Average rating from approved reviews"""
        reviews = self._get_approved_reviews(obj)
        if not reviews:
            return None
        return round(sum(r.rating for r in reviews) / len(reviews), 1)

    def get_total_reviews(self, obj):
        """Total count of approved reviews"""
        return len(self._get_approved_reviews(obj))


class ProductCreateUpdateSerializer(serializers.ModelSerializer):
    """Serializer for creating and updating products"""
    tags = serializers.PrimaryKeyRelatedField(
        many=True, queryset=Tag.objects.all(), required=False
    )

    class Meta:
        model = Product
        fields = ['id', 'name', 'slug', 'description', 'category', 'is_active',
                  'featured_image', 'tags']

    def create(self, validated_data):
        """Create product with auto-generated slug if not provided"""
        if not validated_data.get('slug'):
            validated_data['slug'] = slugify(validated_data['name'])
        return super().create(validated_data)

    def update(self, instance, validated_data):
        """Update slug when name changes and no explicit slug was provided"""
        if 'name' in validated_data and 'slug' not in validated_data:
            validated_data['slug'] = slugify(validated_data['name'])
        return super().update(instance, validated_data)


class ProductVariantCreateUpdateSerializer(serializers.ModelSerializer):
    """Serializer for creating and updating product variants"""

    class Meta:
        model = ProductVariant
        fields = ['id', 'product', 'sku', 'price', 'discount_price', 'stock',
                  'weight', 'dimensions', 'is_active', 'discount_start', 'discount_end']

    def validate(self, data):
        """Validate discount date ordering"""
        if data.get('discount_start') and data.get('discount_end'):
            if data['discount_start'] >= data['discount_end']:
                raise serializers.ValidationError(
                    "Discount end date must be after start date."
                )
        return data


class HeroBannerSerializer(serializers.ModelSerializer):
    category_name = serializers.CharField(source='category.name', read_only=True)
    category_slug = serializers.CharField(source='category.slug', read_only=True)
    target_url = serializers.CharField(read_only=True)
    image = serializers.ImageField(required=False, allow_null=True)
    image_url = serializers.CharField(required=False, allow_blank=True)

    class Meta:
        model = HeroBanner
        fields = [
            'id',
            'title',
            'subtitle',
            'tag',
            'price_note',
            'image',
            'image_url',
            'category',
            'category_name',
            'category_slug',
            'link_url',
            'target_url',
            'accent_glow',
            'sort_order',
            'is_active',
            'created_at',
            'updated_at',
        ]

    def to_representation(self, instance):
        data = super().to_representation(instance)
        data['image_url'] = instance.effective_image_url
        return data


class StoreBrandingSerializer(serializers.ModelSerializer):
    logo = serializers.ImageField(required=False, allow_null=True)
    logo_url = serializers.CharField(required=False, allow_blank=True)
    favicon = serializers.ImageField(required=False, allow_null=True)
    favicon_url = serializers.CharField(required=False, allow_blank=True)

    class Meta:
        model = StoreBranding
        fields = [
            'id',
            'name',
            'tagline',
            'logo',
            'logo_url',
            'favicon',
            'favicon_url',
            'is_active',
            'created_at',
            'updated_at',
        ]

    def to_representation(self, instance):
        data = super().to_representation(instance)
        data['logo_url'] = instance.effective_logo_url
        data['favicon_url'] = instance.effective_favicon_url
        return data


