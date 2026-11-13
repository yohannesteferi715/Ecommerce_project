from django.db import models
from django.utils.text import slugify
from django.contrib.auth import get_user_model
from django.core.validators import MinValueValidator, MaxValueValidator

User = get_user_model()


class Category(models.Model):
    name = models.CharField(max_length=255)
    slug = models.SlugField(unique=True, blank=True)

    parent = models.ForeignKey(
        'self',
        on_delete=models.CASCADE,
        null=True,
        blank=True,
        related_name='children',
    )

    description = models.TextField(max_length=600)
    image = models.ImageField(upload_to='categories/', blank=True, null=True)
    sort_order = models.PositiveIntegerField(default=0)
    is_active = models.BooleanField(default=True)
    featured = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        # B9 FIX: merged two conflicting Meta classes into one
        verbose_name = "Category"
        verbose_name_plural = "Categories"
        ordering = ['sort_order', 'name']

    def __str__(self):
        return self.name

    def save(self, *args, **kwargs):
        if not self.slug or self.slug != slugify(self.name):
            self.slug = slugify(self.name)
        super().save(*args, **kwargs)

    def get_descendant_ids(self, include_self=True):
        """Return list of category IDs including self and all active descendant subcategories."""
        ids = [self.id] if include_self else []
        queue = [self]
        while queue:
            current = queue.pop(0)
            for child in current.children.filter(is_active=True):
                ids.append(child.id)
                queue.append(child)
        return ids


# Product related models defined below

class Product(models.Model):
    name = models.CharField(max_length=255)
    slug = models.SlugField(unique=True, blank=True)
    description = models.TextField(blank=True)
    category = models.ForeignKey(
        Category, on_delete=models.SET_NULL, null=True, blank=True, related_name='products'
    )
    is_active = models.BooleanField(default=True)
    featured_image = models.ImageField(upload_to='products/featured/', null=True, blank=True)
    views_count = models.PositiveIntegerField(default=0)
    sales_count = models.PositiveIntegerField(default=0)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    tags = models.ManyToManyField('Tag', related_name='products', blank=True)

    def __str__(self):
        return self.name


class Attribute(models.Model):
    name = models.CharField(max_length=100)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return self.name


class AttributeValue(models.Model):
    attribute = models.ForeignKey(Attribute, on_delete=models.CASCADE, related_name='values')
    value = models.CharField(max_length=100)
    is_default = models.BooleanField(default=False)
    sort_order = models.PositiveIntegerField(default=0)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        unique_together = ('attribute', 'value')
        ordering = ['sort_order']

    def __str__(self):
        return f"{self.attribute.name}: {self.value}"


class ProductVariant(models.Model):
    product = models.ForeignKey(Product, on_delete=models.CASCADE, related_name='variants')
    sku = models.CharField(max_length=100, unique=True, blank=True)
    price = models.DecimalField(max_digits=12, decimal_places=2)
    discount_price = models.DecimalField(max_digits=12, decimal_places=2, null=True, blank=True)
    stock = models.PositiveIntegerField(default=0)
    weight = models.DecimalField(max_digits=8, decimal_places=2, null=True, blank=True)
    dimensions = models.CharField(max_length=255, null=True, blank=True)
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    discount_start = models.DateTimeField(null=True, blank=True)
    discount_end = models.DateTimeField(null=True, blank=True)

    def __str__(self):
        return f"{self.product.name} - {self.sku}"


class ProductVariantAttribute(models.Model):
    variant = models.ForeignKey(ProductVariant, on_delete=models.CASCADE, related_name='variant_attributes')
    attribute = models.ForeignKey(Attribute, on_delete=models.CASCADE)
    value = models.ForeignKey(AttributeValue, on_delete=models.CASCADE)

    class Meta:
        unique_together = ('variant', 'attribute', 'value')

    def __str__(self):
        return f"{self.variant.sku} - {self.attribute.name}: {self.value.value}"


class ProductImage(models.Model):
    product = models.ForeignKey(
        Product, on_delete=models.CASCADE, null=True, blank=True, related_name='images'
    )
    variant = models.ForeignKey(
        ProductVariant, on_delete=models.CASCADE, null=True, blank=True, related_name='images'
    )
    image = models.ImageField(upload_to='products/images/')
    alt_text = models.CharField(max_length=255, blank=True)
    is_featured = models.BooleanField(default=False)
    sort_order = models.PositiveIntegerField(default=0)

    class Meta:
        ordering = ['sort_order']


class ProductReview(models.Model):
    class ReviewStatus(models.TextChoices):
        PENDING = 'PENDING', 'Pending'
        APPROVED = 'APPROVED', 'Approved'
        REJECTED = 'REJECTED', 'Rejected'
        FLAGGED = 'FLAGGED', 'Flagged'

    product = models.ForeignKey(Product, on_delete=models.CASCADE, related_name='reviews')
    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name='reviews')
    rating = models.PositiveSmallIntegerField(
        validators=[MinValueValidator(1), MaxValueValidator(5)]
    )
    title = models.CharField(max_length=120, blank=True, default='')
    comment = models.TextField()
    status = models.CharField(
        max_length=20,
        choices=ReviewStatus.choices,
        default=ReviewStatus.PENDING,
        db_index=True,
    )
    is_approved = models.BooleanField(default=False, db_index=True)
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['-created_at']
        constraints = [
            models.UniqueConstraint(
                fields=['user', 'product'],
                name='unique_user_product_review',
            ),
            models.CheckConstraint(
                check=models.Q(rating__gte=1, rating__lte=5),
                name='product_review_rating_1_to_5',
            ),
        ]
        indexes = [
            models.Index(fields=['product', 'status']),
            models.Index(fields=['product', 'rating']),
            models.Index(fields=['user', 'created_at']),
        ]

    def __str__(self):
        return f"{self.user} - {self.product.name} ({self.rating}★)"

    def save(self, *args, **kwargs):
        # Synchronize is_approved boolean flag with moderation status
        if self.status == self.ReviewStatus.APPROVED:
            self.is_approved = True
        elif self.status in [self.ReviewStatus.REJECTED, self.ReviewStatus.PENDING, self.ReviewStatus.FLAGGED]:
            self.is_approved = False
        super().save(*args, **kwargs)


class ReviewVote(models.Model):
    class VoteType(models.TextChoices):
        HELPFUL = 'HELPFUL', 'Helpful'
        NOT_HELPFUL = 'NOT_HELPFUL', 'Not Helpful'

    review = models.ForeignKey(ProductReview, on_delete=models.CASCADE, related_name='votes')
    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name='review_votes')
    vote_type = models.CharField(max_length=20, choices=VoteType.choices)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['-created_at']
        constraints = [
            models.UniqueConstraint(
                fields=['review', 'user'],
                name='unique_review_user_vote',
            ),
        ]
        indexes = [
            models.Index(fields=['review', 'vote_type']),
            models.Index(fields=['user', 'created_at']),
        ]

    def __str__(self):
        return f"{self.user} - {self.vote_type} on review #{self.review_id}"


class Tag(models.Model):
    name = models.CharField(max_length=50)
    slug = models.SlugField(unique=True)

    def __str__(self):
        return self.name


class HeroBanner(models.Model):
    title = models.CharField(max_length=150)
    subtitle = models.CharField(max_length=255, blank=True)
    tag = models.CharField(max_length=50, blank=True)
    price_note = models.CharField(max_length=50, blank=True)
    image = models.ImageField(upload_to='banners/', blank=True, null=True)
    image_url = models.URLField(max_length=500, blank=True)
    category = models.ForeignKey(
        Category, on_delete=models.SET_NULL, null=True, blank=True, related_name='hero_banners'
    )
    link_url = models.CharField(
        max_length=255,
        blank=True,
        help_text="Custom URL link if overriding direct category route",
    )
    accent_glow = models.CharField(
        max_length=50,
        default='rgba(59, 130, 246, 0.25)',
        help_text="CSS rgba accent color for ambient hero glow",
    )
    sort_order = models.PositiveIntegerField(default=0)
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = "Hero Banner"
        verbose_name_plural = "Hero Banners"
        ordering = ['sort_order', 'id']

    def __str__(self):
        return self.title

    @property
    def effective_image_url(self):
        if self.image_url:
            return self.image_url
        if self.image:
            return self.image.url
        return ""

    @property
    def target_url(self):
        if self.link_url:
            return self.link_url
        if self.category:
            return f"/products?category={self.category.id}"
        return "/products"


class StoreBranding(models.Model):
    name = models.CharField(max_length=100, default="YoShop")
    tagline = models.CharField(
        max_length=255,
        default="Ethiopia's Premier Online Marketplace",
        blank=True,
    )
    logo = models.ImageField(upload_to='branding/', blank=True, null=True)
    logo_url = models.URLField(
        max_length=500,
        blank=True,
        default="https://res.cloudinary.com/dheg0kjs0/image/upload/v1793347785/YoShop_Purple_Shopping_Logo.png",
    )
    favicon = models.ImageField(upload_to='branding/', blank=True, null=True)
    favicon_url = models.URLField(
        max_length=500,
        blank=True,
        default="https://res.cloudinary.com/dheg0kjs0/image/upload/v1793349336/Gemini_Generated_Image_h89n4kh89n4kh89n.jpg",
    )
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = "Store Branding"
        verbose_name_plural = "Store Branding"

    def __str__(self):
        return f"{self.name} Branding"

    @property
    def effective_logo_url(self):
        if self.logo_url:
            return self.logo_url
        if self.logo:
            return self.logo.url
        return "https://res.cloudinary.com/dheg0kjs0/image/upload/v1793347785/YoShop_Purple_Shopping_Logo.png"

    @property
    def effective_favicon_url(self):
        if self.favicon_url:
            return self.favicon_url
        if self.favicon:
            return self.favicon.url
        return "https://res.cloudinary.com/dheg0kjs0/image/upload/v1793349336/Gemini_Generated_Image_h89n4kh89n4kh89n.jpg"


