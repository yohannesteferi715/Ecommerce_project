from django.contrib import admin
from .models import (
    Category,
    Product,
    Attribute,
    AttributeValue,
    ProductVariant,
    ProductVariantAttribute,
    ProductImage,
    ProductReview,
    ReviewVote,
    Tag,
    HeroBanner,
    StoreBranding,
)

for model in [Category, Product, Attribute, AttributeValue, ProductVariant, ProductVariantAttribute, ProductImage, ProductReview, ReviewVote, Tag]:
    admin.site.register(model)


@admin.register(HeroBanner)
class HeroBannerAdmin(admin.ModelAdmin):
    list_display = ['title', 'category', 'tag', 'price_note', 'sort_order', 'is_active', 'created_at']
    list_editable = ['sort_order', 'is_active']
    search_fields = ['title', 'subtitle', 'tag']
    list_filter = ['is_active', 'category']


@admin.register(StoreBranding)
class StoreBrandingAdmin(admin.ModelAdmin):
    list_display = ['name', 'tagline', 'is_active', 'updated_at']
    list_editable = ['is_active']
    search_fields = ['name', 'tagline']


