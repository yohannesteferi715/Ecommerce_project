from django.db.models import Avg, Count, Exists, F, Max, Min, OuterRef, Prefetch, Q, Subquery
from django.shortcuts import get_object_or_404
from django.utils import timezone

import cloudinary.uploader

from django_filters.rest_framework import  DjangoFilterBackend  # B2 FIX: was missing

from rest_framework import filters, status
from rest_framework.generics import (
    CreateAPIView,
    DestroyAPIView,
    ListAPIView,
    ListCreateAPIView,
    RetrieveAPIView,
    RetrieveUpdateDestroyAPIView,
    UpdateAPIView,
)
from rest_framework.parsers import FormParser, JSONParser, MultiPartParser
from rest_framework.permissions import AllowAny, IsAdminUser, IsAuthenticated, IsAuthenticatedOrReadOnly
from rest_framework.response import Response
from rest_framework.views import APIView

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
from project_apps.products.api.serializers import (
    AttributeSerializer,
    AttributeValueSerializer,
    CategorySerializer,
    ProductCreateUpdateSerializer,
    ProductDetailSerializer,
    ProductImageSerializer,
    ProductListSerializer,
    ProductReviewSerializer,
    ProductReviewCreateUpdateSerializer,
    ReviewVoteSerializer,
    AdminReviewModerationSerializer,
    ProductVariantAttributeSerializer,
    ProductVariantCreateUpdateSerializer,
    ProductVariantSerializer,
    TagSerializer,
    HeroBannerSerializer,
    StoreBrandingSerializer,
)
from project_apps.products.services import (
    check_user_review_eligibility,
    calculate_product_rating_summary,
    is_verified_purchase,
)
from project_apps.deals.pricing import get_active_deal_items_prefetch
from .permissions import IsAdminOrReadOnly, IsOwnerOrReadOnly
from project_apps.products.pagination import ProductPagination


def _verified_purchase_exists_subquery():
    """Subquery checking whether a review author has a completed/delivered order for the product."""
    from project_apps.orders.models import Order

    return Exists(
        Order.objects.filter(
            user_id=OuterRef('user_id'),
            items__variant__product_id=OuterRef('product_id'),
        )
        .filter(
            Q(status=Order.Status.COMPLETED)
            | Q(fulfillment_status=Order.FulfillmentStatus.DELIVERED)
        )
        .exclude(status=Order.Status.CANCELLED)
    )


# ---------------------------------------------------------------------------
# Category Views
# ---------------------------------------------------------------------------

class CategoryListCreateAPIView(ListCreateAPIView):
    """List all top-level active categories or create a new category"""
    serializer_class = CategorySerializer
    permission_classes = [IsAdminOrReadOnly]
    filter_backends = [filters.SearchFilter, filters.OrderingFilter]
    search_fields = ['name']
    ordering_fields = ['name']
    ordering = ['name']

    def get_queryset(self):
        if self.request.user and getattr(self.request.user, 'is_staff', False) and self.request.query_params.get('all') == 'true':
            return Category.objects.prefetch_related('children__children__children').all()
        # Returns top-level active categories only
        return Category.objects.filter(is_active=True, parent=None).prefetch_related('children__children__children')


class CategoryDetailAPIView(RetrieveUpdateDestroyAPIView):
    """Retrieve, update or delete a category"""
    queryset = Category.objects.all()
    serializer_class = CategorySerializer
    permission_classes = [IsAdminOrReadOnly]
    lookup_field = 'slug'
    lookup_url_kwarg = 'slug'


# ---------------------------------------------------------------------------
# Tag Views
# ---------------------------------------------------------------------------

class TagListCreateAPIView(ListCreateAPIView):
    """List all tags or create a new tag"""
    queryset = Tag.objects.all()
    serializer_class = TagSerializer
    permission_classes = [IsAdminUser]
    filter_backends = [filters.SearchFilter, filters.OrderingFilter]
    search_fields = ['name']
    # C5 FIX: removed 'created_at' — Tag model has no created_at field
    ordering_fields = ['name']
    ordering = ['name']


class TagDetailAPIView(RetrieveUpdateDestroyAPIView):
    """Retrieve, update or delete a tag"""
    queryset = Tag.objects.all()
    serializer_class = TagSerializer
    permission_classes = [IsAdminUser]
    lookup_field = 'slug'
    lookup_url_kwarg = 'slug'


# ---------------------------------------------------------------------------
# Attribute Views
# ---------------------------------------------------------------------------

class AttributeListCreateAPIView(ListCreateAPIView):
    """List all attributes or create a new attribute"""
    queryset = Attribute.objects.all()
    serializer_class = AttributeSerializer
    permission_classes = [IsAdminUser]
    filter_backends = [filters.SearchFilter, filters.OrderingFilter]
    search_fields = ['name']
    ordering_fields = ['name', 'created_at']
    ordering = ['name']


class AttributeDetailAPIView(RetrieveUpdateDestroyAPIView):
    """Retrieve, update or delete an attribute"""
    queryset = Attribute.objects.all()
    serializer_class = AttributeSerializer
    permission_classes = [IsAdminUser]


# ---------------------------------------------------------------------------
# Attribute Value Views
# ---------------------------------------------------------------------------

class AttributeValueListCreateAPIView(ListCreateAPIView):
    """List attribute values or create a new attribute value"""
    queryset = AttributeValue.objects.all()
    serializer_class = AttributeValueSerializer
    permission_classes = [IsAdminOrReadOnly]
    filter_backends = [DjangoFilterBackend, filters.OrderingFilter]
    filterset_fields = ['attribute']
    ordering_fields = ['value', 'sort_order']
    ordering = ['sort_order']


class AttributeValueDetailAPIView(RetrieveUpdateDestroyAPIView):
    """Retrieve, update or delete an attribute value"""
    queryset = AttributeValue.objects.all()
    serializer_class = AttributeValueSerializer
    permission_classes = [IsAdminOrReadOnly]


# ---------------------------------------------------------------------------
# Product Variant Attribute Views
# ---------------------------------------------------------------------------

class ProductVariantAttributeListCreateAPIView(ListCreateAPIView):
    """List variant attributes or create new"""
    queryset = ProductVariantAttribute.objects.all()
    serializer_class = ProductVariantAttributeSerializer
    permission_classes = [IsAdminUser]
    filter_backends = [DjangoFilterBackend]
    filterset_fields = ['variant', 'attribute']


class ProductVariantAttributeDetailAPIView(RetrieveUpdateDestroyAPIView):
    """Retrieve, update or delete a variant attribute"""
    queryset = ProductVariantAttribute.objects.all()
    serializer_class = ProductVariantAttributeSerializer
    permission_classes = [IsAdminUser]


# ---------------------------------------------------------------------------
# Product Image Views
# ---------------------------------------------------------------------------

class ProductImageListCreateAPIView(ListCreateAPIView):
    """List product images or upload new image"""
    serializer_class = ProductImageSerializer
    permission_classes = [IsAdminUser]

    def get_queryset(self):
        product_id = self.kwargs.get('product_id')
        variant_id = self.kwargs.get('variant_id')
        queryset = ProductImage.objects.all()
        if product_id:
            queryset = queryset.filter(product_id=product_id)
        if variant_id:
            queryset = queryset.filter(variant_id=variant_id)
        return queryset


class ProductImageDetailAPIView(RetrieveUpdateDestroyAPIView):
    """Retrieve, update or delete a product image"""
    queryset = ProductImage.objects.all()
    serializer_class = ProductImageSerializer
    permission_classes = [IsAdminUser]


# ---------------------------------------------------------------------------
# Product Review Views
# ---------------------------------------------------------------------------

class ProductReviewListCreateAPIView(ListCreateAPIView):
    """
    GET: List approved reviews for a product with pagination, rating filter, and sorting.
    POST: Submit a new review after independent backend verification of purchase eligibility.
    """
    pagination_class = ProductPagination
    filter_backends = [DjangoFilterBackend, filters.OrderingFilter]
    filterset_fields = ['rating']
    ordering_fields = ['created_at', 'rating', 'helpful_count']
    ordering = ['-created_at']

    def get_permissions(self):
        if self.request.method == 'POST':
            return [IsAuthenticated()]
        return [AllowAny()]

    def get_serializer_class(self):
        if self.request.method == 'POST':
            return ProductReviewCreateUpdateSerializer
        return ProductReviewSerializer

    def get_serializer_context(self):
        context = super().get_serializer_context()
        if self.request.user and self.request.user.is_authenticated:
            product_id = self.kwargs.get('product_id')
            user_votes = ReviewVote.objects.filter(
                user=self.request.user,
                review__product_id=product_id,
            ).values_list('review_id', 'vote_type')
            context['user_votes_map'] = dict(user_votes)
        return context

    def get_queryset(self):
        product_id = self.kwargs.get('product_id')
        queryset = (
            ProductReview.objects.filter(
                product_id=product_id,
                status=ProductReview.ReviewStatus.APPROVED,
            )
            .select_related('user', 'product')
            .annotate(
                is_verified=_verified_purchase_exists_subquery(),
                helpful_count=Count('votes', filter=Q(votes__vote_type=ReviewVote.VoteType.HELPFUL)),
                unhelpful_count=Count('votes', filter=Q(votes__vote_type=ReviewVote.VoteType.NOT_HELPFUL)),
            )
        )

        rating_param = self.request.query_params.get('rating')
        if rating_param and rating_param.isdigit():
            queryset = queryset.filter(rating=int(rating_param))

        ordering_param = self.request.query_params.get('ordering')
        if ordering_param == 'newest' or ordering_param == '-created_at':
            queryset = queryset.order_by('-created_at')
        elif ordering_param == 'oldest' or ordering_param == 'created_at':
            queryset = queryset.order_by('created_at')
        elif ordering_param == 'highest_rating':
            queryset = queryset.order_by('-rating', '-created_at')
        elif ordering_param == 'lowest_rating':
            queryset = queryset.order_by('rating', '-created_at')
        elif ordering_param == 'most_helpful':
            queryset = queryset.order_by('-helpful_count', '-created_at')
        else:
            queryset = queryset.order_by('-created_at')

        return queryset

    def create(self, request, *args, **kwargs):
        product_id = self.kwargs.get('product_id')
        product = get_object_or_404(Product, id=product_id, is_active=True)

        eligibility = check_user_review_eligibility(request.user, product)
        if not eligibility['can_review']:
            if eligibility['reason'] == 'ALREADY_REVIEWED':
                return Response(eligibility, status=status.HTTP_409_CONFLICT)
            return Response(eligibility, status=status.HTTP_403_FORBIDDEN)

        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        review = serializer.save(
            user=request.user,
            product=product,
            status=ProductReview.ReviewStatus.PENDING,
            is_approved=False,
        )

        output_serializer = ProductReviewSerializer(review, context={'request': request})
        return Response(output_serializer.data, status=status.HTTP_201_CREATED)


class ProductRatingSummaryAPIView(APIView):
    """Retrieve aggregate rating statistics for approved reviews of a product"""
    permission_classes = [AllowAny]

    def get(self, request, product_id):
        product = get_object_or_404(Product, id=product_id)
        summary = calculate_product_rating_summary(product)
        return Response(summary, status=status.HTTP_200_OK)


class ProductReviewEligibilityAPIView(APIView):
    """Check if the requesting user is eligible to review the given product"""
    permission_classes = [AllowAny]

    def get(self, request, product_id):
        product = get_object_or_404(Product, id=product_id)
        eligibility = check_user_review_eligibility(request.user, product)
        return Response(eligibility, status=status.HTTP_200_OK)


class MyReviewListAPIView(ListAPIView):
    """Retrieve all reviews written by the authenticated customer"""
    permission_classes = [IsAuthenticated]
    serializer_class = ProductReviewSerializer
    pagination_class = ProductPagination

    def get_queryset(self):
        return (
            ProductReview.objects.filter(user=self.request.user)
            .select_related('product', 'user')
            .annotate(
                helpful_count=Count('votes', filter=Q(votes__vote_type=ReviewVote.VoteType.HELPFUL)),
                unhelpful_count=Count('votes', filter=Q(votes__vote_type=ReviewVote.VoteType.NOT_HELPFUL)),
            )
            .order_by('-created_at')
        )


class MyReviewDetailAPIView(RetrieveUpdateDestroyAPIView):
    """Retrieve, update or delete a customer's own review"""
    permission_classes = [IsAuthenticated, IsOwnerOrReadOnly]

    def get_serializer_class(self):
        if self.request.method in ['PUT', 'PATCH']:
            return ProductReviewCreateUpdateSerializer
        return ProductReviewSerializer

    def get_queryset(self):
        return (
            ProductReview.objects.filter(user=self.request.user)
            .select_related('product', 'user')
            .annotate(
                helpful_count=Count('votes', filter=Q(votes__vote_type=ReviewVote.VoteType.HELPFUL)),
                unhelpful_count=Count('votes', filter=Q(votes__vote_type=ReviewVote.VoteType.NOT_HELPFUL)),
            )
        )

    def perform_update(self, serializer):
        serializer.save(
            status=ProductReview.ReviewStatus.PENDING,
            is_approved=False,
        )


class ProductReviewDetailAPIView(RetrieveUpdateDestroyAPIView):
    """Retrieve, update or delete a product review by ID (Owner or Admin)"""
    queryset = ProductReview.objects.all().select_related('user', 'product')
    permission_classes = [IsOwnerOrReadOnly]

    def get_serializer_class(self):
        if self.request.method in ['PUT', 'PATCH']:
            return ProductReviewCreateUpdateSerializer
        return ProductReviewSerializer

    def perform_update(self, serializer):
        serializer.save(
            status=ProductReview.ReviewStatus.PENDING,
            is_approved=False,
        )


class ReviewVoteAPIView(APIView):
    """Submit, update, or remove a helpfulness vote on a review"""
    permission_classes = [IsAuthenticated]

    def post(self, request, review_id):
        review = get_object_or_404(ProductReview, id=review_id)

        if review.user == request.user:
            return Response(
                {"detail": "You cannot vote on your own review."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        serializer = ReviewVoteSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        vote_type = serializer.validated_data['vote_type']

        vote, created = ReviewVote.objects.update_or_create(
            review=review,
            user=request.user,
            defaults={'vote_type': vote_type},
        )

        helpful_votes = review.votes.filter(vote_type=ReviewVote.VoteType.HELPFUL).count()
        unhelpful_votes = review.votes.filter(vote_type=ReviewVote.VoteType.NOT_HELPFUL).count()

        return Response(
            {
                "message": "Vote recorded successfully.",
                "vote_type": vote.vote_type,
                "helpful_votes": helpful_votes,
                "unhelpful_votes": unhelpful_votes,
                "user_vote": vote.vote_type,
            },
            status=status.HTTP_201_CREATED if created else status.HTTP_200_OK,
        )

    def delete(self, request, review_id):
        review = get_object_or_404(ProductReview, id=review_id)
        ReviewVote.objects.filter(review=review, user=request.user).delete()

        helpful_votes = review.votes.filter(vote_type=ReviewVote.VoteType.HELPFUL).count()
        unhelpful_votes = review.votes.filter(vote_type=ReviewVote.VoteType.NOT_HELPFUL).count()

        return Response(
            {
                "message": "Vote removed successfully.",
                "helpful_votes": helpful_votes,
                "unhelpful_votes": unhelpful_votes,
                "user_vote": None,
            },
            status=status.HTTP_200_OK,
        )


# ---------------------------------------------------------------------------
# Admin Review Management Views
# ---------------------------------------------------------------------------

class AdminReviewListAPIView(ListAPIView):
    """List all reviews for admin with filtering by status and rating"""
    serializer_class = ProductReviewSerializer
    permission_classes = [IsAdminUser]
    filter_backends = [DjangoFilterBackend, filters.SearchFilter]
    filterset_fields = ['rating', 'is_approved', 'status', 'product']
    search_fields = ['title', 'comment', 'user__email', 'user__full_name', 'product__name']

    def get_serializer_context(self):
        context = super().get_serializer_context()
        if self.request.user and self.request.user.is_authenticated:
            user_votes = ReviewVote.objects.filter(user=self.request.user).values_list('review_id', 'vote_type')
            context['user_votes_map'] = dict(user_votes)
        return context

    def get_queryset(self):
        return (
            ProductReview.objects.select_related('user', 'product')
            .annotate(
                is_verified=_verified_purchase_exists_subquery(),
                helpful_count=Count('votes', filter=Q(votes__vote_type=ReviewVote.VoteType.HELPFUL)),
                unhelpful_count=Count('votes', filter=Q(votes__vote_type=ReviewVote.VoteType.NOT_HELPFUL)),
            )
            .order_by('-created_at')
        )


class AdminReviewApproveAPIView(APIView):
    """Admin action to approve a review"""
    permission_classes = [IsAdminUser]

    def _handle_approval(self, request, pk):
        review = get_object_or_404(ProductReview, pk=pk)
        review.status = ProductReview.ReviewStatus.APPROVED
        review.is_approved = True
        review.save(update_fields=['status', 'is_approved', 'updated_at'])
        serializer = ProductReviewSerializer(review, context={'request': request})
        return Response(
            {"message": "Review approved successfully", "review": serializer.data},
            status=status.HTTP_200_OK,
        )

    def patch(self, request, pk):
        return self._handle_approval(request, pk)

    def post(self, request, pk):
        return self._handle_approval(request, pk)


class AdminReviewRejectAPIView(APIView):
    """Admin action to reject a review"""
    permission_classes = [IsAdminUser]

    def post(self, request, pk):
        review = get_object_or_404(ProductReview, pk=pk)
        review.status = ProductReview.ReviewStatus.REJECTED
        review.is_approved = False
        review.save(update_fields=['status', 'is_approved', 'updated_at'])
        serializer = ProductReviewSerializer(review, context={'request': request})
        return Response(
            {"message": "Review rejected successfully", "review": serializer.data},
            status=status.HTTP_200_OK,
        )


class AdminReviewFlagAPIView(APIView):
    """Admin action to flag a review for moderation review"""
    permission_classes = [IsAdminUser]

    def post(self, request, pk):
        review = get_object_or_404(ProductReview, pk=pk)
        review.status = ProductReview.ReviewStatus.FLAGGED
        review.is_approved = False
        review.save(update_fields=['status', 'is_approved', 'updated_at'])
        serializer = ProductReviewSerializer(review, context={'request': request})
        return Response(
            {"message": "Review flagged for moderation", "review": serializer.data},
            status=status.HTTP_200_OK,
        )


# ---------------------------------------------------------------------------
# Product Variant Views
# ---------------------------------------------------------------------------

class ProductVariantListCreateAPIView(ListCreateAPIView):
    """List all variants or create a new variant"""
    permission_classes = [IsAdminUser]

    def get_queryset(self):
        product_id = self.kwargs.get('product_id')
        if product_id:
            return ProductVariant.objects.filter(product_id=product_id)
        return ProductVariant.objects.all()

    def get_serializer_class(self):
        if self.request.method == 'POST':
            return ProductVariantCreateUpdateSerializer
        return ProductVariantSerializer

    def perform_create(self, serializer):
        serializer.save(product_id=self.kwargs['product_id'])


class ProductVariantDetailAPIView(RetrieveUpdateDestroyAPIView):
    """Retrieve, update or delete a product variant"""
    queryset = ProductVariant.objects.all()
    # B10 FIX: missing permission_classes; any unauthenticated user could mutate variants
    permission_classes = [IsAdminOrReadOnly]
 
    def get_serializer_class(self):
        if self.request.method in ['PUT', 'PATCH']:
            return ProductVariantCreateUpdateSerializer
        return ProductVariantSerializer


# ---------------------------------------------------------------------------
# Product Views
# ---------------------------------------------------------------------------

class ProductListAPIView(ListAPIView):
    """List all active products with filtering, searching and ordering"""
    serializer_class = ProductListSerializer
    pagination_class = ProductPagination
    filter_backends = [DjangoFilterBackend, filters.SearchFilter, filters.OrderingFilter]
    filterset_fields = ['is_active', 'tags']
    search_fields = ['name', 'description', 'category__name', 'variants__sku']
    ordering_fields = ['created_at', 'views_count', 'sales_count']
    ordering = ['-created_at']

    def get_queryset(self):
        if self.request.user and getattr(self.request.user, 'is_staff', False) and self.request.query_params.get('all') == 'true':
            queryset = Product.objects.all()
        else:
            queryset = Product.objects.filter(is_active=True)

        # Category filter: supports category ID or slug, and includes all descendant subcategories
        category_param = self.request.query_params.get('category')
        if category_param:
            if str(category_param).isdigit():
                category = Category.objects.filter(id=int(category_param)).first()
            else:
                category = Category.objects.filter(slug=category_param).first()

            if category:
                cat_ids = category.get_descendant_ids(include_self=True)
                queryset = queryset.filter(category_id__in=cat_ids)
            else:
                queryset = queryset.none()

        # O4 / B5 FIX: price-range filter using DB aggregation, not Python iteration
        min_price = self.request.query_params.get('min_price')
        max_price = self.request.query_params.get('max_price')
        if min_price or max_price:
            # Annotate each product with its cheapest active variant price
            queryset = queryset.annotate(
                cheapest_variant=Min('variants__price', filter=Q(variants__is_active=True))
            )
            if min_price:
                queryset = queryset.filter(cheapest_variant__gte=float(min_price))
            if max_price:
                queryset = queryset.filter(cheapest_variant__lte=float(max_price))

        # Filter by attribute value
        attribute_search = self.request.query_params.get('attribute')
        if attribute_search:
            queryset = queryset.filter(
                variants__variant_attributes__value__value__icontains=attribute_search
            ).distinct()

        # On-sale products
        on_sale = self.request.query_params.get('on_sale')
        if on_sale and on_sale.lower() == 'true':
            now = timezone.now()
            queryset = queryset.filter(
                variants__discount_price__isnull=False,
                variants__discount_start__lte=now,
                variants__discount_end__gte=now,
            ).distinct()

        # In-stock products
        in_stock = self.request.query_params.get('in_stock')
        if in_stock and in_stock.lower() == 'true':
            queryset = queryset.filter(variants__stock__gt=0).distinct()

        avg_rating_subquery = (
            ProductReview.objects.filter(
                product_id=OuterRef('pk'),
                is_approved=True,
            )
            .values('product_id')
            .annotate(avg=Avg('rating'))
            .values('avg')[:1]
        )

        active_variants_prefetch = Prefetch(
            'variants',
            queryset=ProductVariant.objects.filter(is_active=True).prefetch_related(
                get_active_deal_items_prefetch()
            ),
            to_attr='_prefetched_active_variants',
        )

        return (
            queryset.select_related('category')
            .annotate(avg_approved_rating=Subquery(avg_rating_subquery))
            .prefetch_related(active_variants_prefetch)
            .distinct()
        )

    # B6 FIX: removed the list() override that crashed when no paginator was
    # configured (self.paginator would be None, causing AttributeError).
    # The default ListAPIView.list() is correct and sufficient.


class ProductDetailAPIView(RetrieveAPIView):
    """Retrieve detailed product information"""
    serializer_class = ProductDetailSerializer
    lookup_field = 'slug'
    lookup_url_kwarg = 'slug'

    def get_queryset(self):
        approved_reviews_prefetch = Prefetch(
            'reviews',
            queryset=ProductReview.objects.filter(is_approved=True)
            .select_related('user', 'product')
            .annotate(
                is_verified=_verified_purchase_exists_subquery(),
                helpful_count=Count('votes', filter=Q(votes__vote_type=ReviewVote.VoteType.HELPFUL)),
                unhelpful_count=Count('votes', filter=Q(votes__vote_type=ReviewVote.VoteType.NOT_HELPFUL)),
            )
            .order_by('-created_at'),
            to_attr='_prefetched_approved_reviews',
        )
        return (
            Product.objects.filter(is_active=True)
            .select_related('category')
            .prefetch_related(
                'category__children',
                'tags',
                'images',
                'variants__images',
                'variants__variant_attributes__attribute',
                'variants__variant_attributes__value',
                get_active_deal_items_prefetch('variants__deal_items'),
                approved_reviews_prefetch,
            )
        )

    def get_serializer_context(self):
        context = super().get_serializer_context()
        if self.request.user and self.request.user.is_authenticated:
            slug = self.kwargs.get('slug')
            user_votes = ReviewVote.objects.filter(
                user=self.request.user,
                review__product__slug=slug,
            ).values_list('review_id', 'vote_type')
            context['user_votes_map'] = dict(user_votes)
        return context

    def retrieve(self, request, *args, **kwargs):
        instance = self.get_object()
        # Increment view count atomically at DB level without clearing prefetched relations
        Product.objects.filter(pk=instance.pk).update(views_count=F('views_count') + 1)
        instance.views_count = (instance.views_count or 0) + 1
        serializer = self.get_serializer(instance)
        return Response(serializer.data)


class ProductCreateAPIView(CreateAPIView):
    """Create a new product (Admin only)"""
    queryset = Product.objects.all()
    serializer_class = ProductCreateUpdateSerializer
    permission_classes = [IsAdminOrReadOnly]


class ProductUpdateAPIView(UpdateAPIView):
    """Update a product (Admin only)"""
    queryset = Product.objects.all()
    serializer_class = ProductCreateUpdateSerializer
    permission_classes = [IsAdminOrReadOnly]
    lookup_field = 'slug'
    lookup_url_kwarg = 'slug'


class ProductDeleteAPIView(DestroyAPIView):
    """Delete a product (Admin only)"""
    queryset = Product.objects.all()
    permission_classes = [IsAdminOrReadOnly]
    lookup_field = 'slug'
    lookup_url_kwarg = 'slug'


# ---------------------------------------------------------------------------
# Hero Banner Views
# ---------------------------------------------------------------------------

class HeroBannerListCreateAPIView(ListCreateAPIView):
    """List active hero banners for homepage or create a new banner (Admin only)"""
    serializer_class = HeroBannerSerializer
    permission_classes = [IsAdminOrReadOnly]
    parser_classes = [MultiPartParser, FormParser, JSONParser]
    filter_backends = [filters.OrderingFilter]
    ordering_fields = ['sort_order', 'created_at']
    ordering = ['sort_order', 'id']

    def get_queryset(self):
        # Admins can pass ?all=true to view both active and inactive banners
        if self.request.user and self.request.user.is_staff and self.request.query_params.get('all') == 'true':
            return HeroBanner.objects.all().select_related('category')
        return HeroBanner.objects.filter(is_active=True).select_related('category')


class HeroBannerDetailAPIView(RetrieveUpdateDestroyAPIView):
    """Retrieve, update, or delete a hero banner (Admin only for modifications)"""
    queryset = HeroBanner.objects.all().select_related('category')
    serializer_class = HeroBannerSerializer
    permission_classes = [IsAdminOrReadOnly]
    parser_classes = [MultiPartParser, FormParser, JSONParser]


class HeroBannerPhotoUploadAPIView(APIView):
    """
    Dedicated Admin endpoint to upload/replace a hero banner photo directly to Cloudinary.
    - POST /api/products/hero-banners/<pk>/upload-photo/ (updates banner pk image_url)
    - POST /api/products/hero-banners/upload-photo/ (standalone photo upload to Cloudinary)
    """
    permission_classes = [IsAdminUser]
    parser_classes = [MultiPartParser, FormParser]

    def post(self, request, pk=None):
        photo_file = request.FILES.get('photo') or request.FILES.get('image') or request.FILES.get('file')
        if not photo_file:
            return Response(
                {"error": "No image file provided. Send file in 'photo' or 'image' field."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        try:
            upload_result = cloudinary.uploader.upload(
                photo_file,
                folder="Home_page_slider_images",
                resource_type="image",
            )
            secure_url = upload_result.get("secure_url")
            public_id = upload_result.get("public_id")

            banner = None
            if pk:
                banner = get_object_or_404(HeroBanner, pk=pk)
                banner.image_url = secure_url
                banner.save(update_fields=['image_url', 'updated_at'])

            return Response(
                {
                    "message": "Banner photo uploaded to Cloudinary successfully",
                    "secure_url": secure_url,
                    "public_id": public_id,
                    "banner_id": banner.id if banner else None,
                    "banner_title": banner.title if banner else None,
                    "target_url": banner.target_url if banner else None,
                },
                status=status.HTTP_201_CREATED,
            )
        except Exception as e:
            return Response(
                {"error": f"Cloudinary upload failed: {str(e)}"},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR,
            )


# ---------------------------------------------------------------------------
# Store Branding Views (Logo & Favicon)
# ---------------------------------------------------------------------------

class StoreBrandingView(APIView):
    """
    Retrieve or update store branding (name, tagline, logo_url, favicon_url).
    - GET: Public read for frontend layout (Navbar, Footer, HTML head)
    - PUT / PATCH: Admin only for updating brand assets
    """
    parser_classes = [MultiPartParser, FormParser, JSONParser]

    def get_permissions(self):
        if self.request.method in ['GET', 'HEAD', 'OPTIONS']:
            return [IsAuthenticatedOrReadOnly()]
        return [IsAdminUser()]

    def get_object(self):
        branding = StoreBranding.objects.filter(is_active=True).first()
        if not branding:
            branding = StoreBranding.objects.create(
                name="YoShop",
                tagline="Ethiopia's Premier Online Marketplace",
                logo_url="https://res.cloudinary.com/dheg0kjs0/image/upload/v1793347785/YoShop_Purple_Shopping_Logo.png",
                favicon_url="https://res.cloudinary.com/dheg0kjs0/image/upload/v1793349336/Gemini_Generated_Image_h89n4kh89n4kh89n.jpg",
                is_active=True,
            )
        return branding

    def get(self, request):
        branding = self.get_object()
        serializer = StoreBrandingSerializer(branding)
        return Response(serializer.data, status=status.HTTP_200_OK)

    def put(self, request):
        branding = self.get_object()
        serializer = StoreBrandingSerializer(branding, data=request.data)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(serializer.data, status=status.HTTP_200_OK)

    def patch(self, request):
        branding = self.get_object()
        serializer = StoreBrandingSerializer(branding, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(serializer.data, status=status.HTTP_200_OK)


class StoreBrandingUploadLogoAPIView(APIView):
    """Admin endpoint to upload a new store logo file directly to Cloudinary."""
    permission_classes = [IsAdminUser]
    parser_classes = [MultiPartParser, FormParser]

    def post(self, request):
        logo_file = request.FILES.get('logo') or request.FILES.get('image') or request.FILES.get('file')
        if not logo_file:
            return Response(
                {"error": "No logo file provided. Send file in 'logo' or 'image' field."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        try:
            upload_result = cloudinary.uploader.upload(
                logo_file,
                folder="logo",
                resource_type="image",
            )
            secure_url = upload_result.get("secure_url")
            public_id = upload_result.get("public_id")

            branding = StoreBranding.objects.filter(is_active=True).first()
            if not branding:
                branding = StoreBranding.objects.create(name="YoShop")
            branding.logo_url = secure_url
            branding.save(update_fields=['logo_url', 'updated_at'])

            return Response(
                {
                    "message": "Logo uploaded to Cloudinary successfully",
                    "logo_url": secure_url,
                    "public_id": public_id,
                },
                status=status.HTTP_201_CREATED,
            )
        except Exception as e:
            return Response(
                {"error": f"Failed to upload logo: {str(e)}"},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR,
            )


class StoreBrandingUploadFaviconAPIView(APIView):
    """Admin endpoint to upload a new favicon file directly to Cloudinary."""
    permission_classes = [IsAdminUser]
    parser_classes = [MultiPartParser, FormParser]

    def post(self, request):
        favicon_file = request.FILES.get('favicon') or request.FILES.get('image') or request.FILES.get('file')
        if not favicon_file:
            return Response(
                {"error": "No favicon file provided. Send file in 'favicon' or 'image' field."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        try:
            upload_result = cloudinary.uploader.upload(
                favicon_file,
                folder="logo",
                resource_type="image",
            )
            secure_url = upload_result.get("secure_url")
            public_id = upload_result.get("public_id")

            branding = StoreBranding.objects.filter(is_active=True).first()
            if not branding:
                branding = StoreBranding.objects.create(name="YoShop")
            branding.favicon_url = secure_url
            branding.save(update_fields=['favicon_url', 'updated_at'])

            return Response(
                {
                    "message": "Favicon uploaded to Cloudinary successfully",
                    "favicon_url": secure_url,
                    "public_id": public_id,
                },
                status=status.HTTP_201_CREATED,
            )
        except Exception as e:
            return Response(
                {"error": f"Failed to upload favicon: {str(e)}"},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR,
            )



