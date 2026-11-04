# B1 FIX: previous file imported non-existent 'CategoryListView' and registered
# only one broken route.  This file now imports the correct views and registers
# the full route set that matches the defined view classes.

from django.urls import path

from project_apps.products.api.views import (
    AttributeDetailAPIView,
    AttributeListCreateAPIView,
    AttributeValueDetailAPIView,
    AttributeValueListCreateAPIView,
    CategoryDetailAPIView,
    CategoryListCreateAPIView,
    ProductCreateAPIView,
    ProductDeleteAPIView,
    ProductDetailAPIView,
    ProductImageDetailAPIView,
    ProductImageListCreateAPIView,
    ProductListAPIView,
    ProductReviewDetailAPIView,
    ProductReviewListCreateAPIView,
    ProductRatingSummaryAPIView,
    ProductReviewEligibilityAPIView,
    MyReviewListAPIView,
    MyReviewDetailAPIView,
    ReviewVoteAPIView,
    ProductUpdateAPIView,
    ProductVariantAttributeDetailAPIView,
    ProductVariantAttributeListCreateAPIView,
    ProductVariantDetailAPIView,
    ProductVariantListCreateAPIView,
    TagDetailAPIView,
    TagListCreateAPIView,
    AdminReviewApproveAPIView,
    AdminReviewRejectAPIView,
    AdminReviewFlagAPIView,
    AdminReviewListAPIView,
    HeroBannerDetailAPIView,
    HeroBannerListCreateAPIView,
    HeroBannerPhotoUploadAPIView,
    StoreBrandingView,
    StoreBrandingUploadLogoAPIView,
    StoreBrandingUploadFaviconAPIView,
)

app_name = 'products'

urlpatterns = [
    # Store Branding URLs (Logo & Favicon)
    path('branding/', StoreBrandingView.as_view(), name='store-branding'),
    path('branding/upload-logo/', StoreBrandingUploadLogoAPIView.as_view(), name='store-branding-upload-logo'),
    path('branding/upload-favicon/', StoreBrandingUploadFaviconAPIView.as_view(), name='store-branding-upload-favicon'),

    # Hero Banner URLs
    path('hero-banners/', HeroBannerListCreateAPIView.as_view(), name='hero-banner-list'),
    path('hero-banners/<int:pk>/', HeroBannerDetailAPIView.as_view(), name='hero-banner-detail'),
    path('hero-banners/upload-photo/', HeroBannerPhotoUploadAPIView.as_view(), name='hero-banner-upload-photo'),
    path('hero-banners/<int:pk>/upload-photo/', HeroBannerPhotoUploadAPIView.as_view(), name='hero-banner-update-photo'),

    # Category URLs
    path('categories/', CategoryListCreateAPIView.as_view(), name='category-list'),
    path('categories/<slug:slug>/', CategoryDetailAPIView.as_view(), name='category-detail'),

    # Tag URLs
    path('tags/', TagListCreateAPIView.as_view(), name='tag-list'),
    path('tags/<slug:slug>/', TagDetailAPIView.as_view(), name='tag-detail'),

    # Attribute URLs
    path('attributes/', AttributeListCreateAPIView.as_view(), name='attribute-list'),
    path('attributes/<int:pk>/', AttributeDetailAPIView.as_view(), name='attribute-detail'),

    # Attribute Value URLs
    path('attribute-values/', AttributeValueListCreateAPIView.as_view(), name='attribute-value-list'),
    path('attribute-values/<int:pk>/', AttributeValueDetailAPIView.as_view(), name='attribute-value-detail'),

    # Product URLs
    path('', ProductListAPIView.as_view(), name='product-list-root'),
    path('products/', ProductListAPIView.as_view(), name='product-list'),
    path('products/create/', ProductCreateAPIView.as_view(), name='product-create'),
    path('products/<slug:slug>/', ProductDetailAPIView.as_view(), name='product-detail'),
    path('products/<slug:slug>/update/', ProductUpdateAPIView.as_view(), name='product-update'),
    path('products/<slug:slug>/delete/', ProductDeleteAPIView.as_view(), name='product-delete'),

    # Product Variant URLs
    path('variants/', ProductVariantListCreateAPIView.as_view(), name='variant-list'),
    path('products/<int:product_id>/variants/', ProductVariantListCreateAPIView.as_view(), name='product-variant-list'),
    path('variants/<int:pk>/', ProductVariantDetailAPIView.as_view(), name='variant-detail'),

    # Product Variant Attribute URLs
    path('variant-attributes/', ProductVariantAttributeListCreateAPIView.as_view(), name='variant-attribute-list'),
    path('variant-attributes/<int:pk>/', ProductVariantAttributeDetailAPIView.as_view(), name='variant-attribute-detail'),

    # Product Image URLs
    path('product-images/', ProductImageListCreateAPIView.as_view(), name='product-image-list'),
    path('products/<int:product_id>/images/', ProductImageListCreateAPIView.as_view(), name='product-image-list-by-product'),
    path('variants/<int:variant_id>/images/', ProductImageListCreateAPIView.as_view(), name='product-image-list-by-variant'),
    path('product-images/<int:pk>/', ProductImageDetailAPIView.as_view(), name='product-image-detail'),

    # Product Review & Rating URLs (both /api/products/<id>/reviews/ and /api/products/products/<id>/reviews/)
    path('<int:product_id>/reviews/', ProductReviewListCreateAPIView.as_view(), name='product-review-list-short'),
    path('products/<int:product_id>/reviews/', ProductReviewListCreateAPIView.as_view(), name='product-review-list'),
    path('<int:product_id>/rating-summary/', ProductRatingSummaryAPIView.as_view(), name='product-rating-summary-short'),
    path('products/<int:product_id>/rating-summary/', ProductRatingSummaryAPIView.as_view(), name='product-rating-summary'),
    path('<int:product_id>/review-eligibility/', ProductReviewEligibilityAPIView.as_view(), name='product-review-eligibility-short'),
    path('products/<int:product_id>/review-eligibility/', ProductReviewEligibilityAPIView.as_view(), name='product-review-eligibility'),
    path('<int:product_id>/eligibility/', ProductReviewEligibilityAPIView.as_view(), name='product-review-eligibility-alias-short'),
    path('products/<int:product_id>/eligibility/', ProductReviewEligibilityAPIView.as_view(), name='product-review-eligibility-alias'),
    path('reviews/<int:pk>/', ProductReviewDetailAPIView.as_view(), name='product-review-detail'),
    path('reviews/<int:review_id>/vote/', ReviewVoteAPIView.as_view(), name='review-vote'),
    path('products/reviews/<int:review_id>/vote/', ReviewVoteAPIView.as_view(), name='review-vote-alias'),

    # Customer Reviews URLs
    path('my-reviews/', MyReviewListAPIView.as_view(), name='my-reviews-list'),
    path('my-reviews/<int:pk>/', MyReviewDetailAPIView.as_view(), name='my-reviews-detail'),

    # Admin Review Moderation URLs
    path('admin/reviews/', AdminReviewListAPIView.as_view(), name='admin-review-list'),
    path('admin/reviews/<int:pk>/approve/', AdminReviewApproveAPIView.as_view(), name='admin-review-approve'),
    path('admin/reviews/<int:pk>/reject/', AdminReviewRejectAPIView.as_view(), name='admin-review-reject'),
    path('admin/reviews/<int:pk>/flag/', AdminReviewFlagAPIView.as_view(), name='admin-review-flag'),
]
