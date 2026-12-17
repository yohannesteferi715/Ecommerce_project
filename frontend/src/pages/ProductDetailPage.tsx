import React, { useState, useEffect } from 'react';
import { useParams, Link, useNavigate, useLocation } from 'react-router-dom';
import { ArrowLeft, Check, AlertCircle, ShoppingCart } from 'lucide-react';
import { useGetProductBySlugQuery } from '@/services/catalogApi';
import { useAddItemMutation } from '@/services/cartApi';
import { useAppSelector } from '@/store/hooks';
import { selectIsAuthenticated } from '@/store/slices/authSlice';
import type { ProductVariant } from '@/types/catalog';
import { ProductImageGallery } from '@/components/catalog/ProductImageGallery';
import { ProductVariantSelector } from '@/components/catalog/ProductVariantSelector';
import { ProductReviewsSection } from '@/components/catalog/ProductReviewsSection';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Alert } from '@/components/ui/Alert';
import { formatCurrency } from '@/utils/currency';

export const ProductDetailPage: React.FC = () => {
  const { slug } = useParams<{ slug: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  const isAuthenticated = useAppSelector(selectIsAuthenticated);

  const {
    data: product,
    isLoading,
    isError,
    refetch,
  } = useGetProductBySlugQuery(slug || '', {
    skip: !slug,
  });

  const [addItemToCart, { isLoading: isAddingToCart }] = useAddItemMutation();

  const [selectedVariant, setSelectedVariant] = useState<ProductVariant | null>(null);
  const [quantity, setQuantity] = useState(1);
  const [addedNotice, setAddedNotice] = useState(false);
  const [addError, setAddError] = useState<string | null>(null);

  // Initialize selected variant once product loads
  useEffect(() => {
    if (product?.variants && product.variants.length > 0) {
      const defaultVar =
        product.variants.find((v) => v.is_active && v.stock > 0) ||
        product.variants.find((v) => v.is_active) ||
        product.variants[0];
      setSelectedVariant(defaultVar);
    }
  }, [product]);

  if (isLoading) {
    return (
      <div className="py-8 animate-pulse space-y-6">
        <div className="h-4 bg-gray-200 rounded w-28" />
        <div className="grid grid-cols-1 md:grid-cols-2 gap-10">
          <div className="aspect-square bg-gray-200 rounded-2xl" />
          <div className="space-y-4">
            <div className="h-8 bg-gray-200 rounded w-3/4" />
            <div className="h-6 bg-gray-200 rounded w-1/4" />
            <div className="h-24 bg-gray-200 rounded w-full" />
            <div className="h-12 bg-gray-200 rounded w-full" />
          </div>
        </div>
      </div>
    );
  }

  if (isError || !product) {
    return (
      <div className="py-12 max-w-xl mx-auto text-center space-y-4">
        <Alert type="error" title="Product Not Found">
          The requested product could not be found or is no longer available.
        </Alert>
        <div className="pt-2 flex justify-center gap-3">
          <Button variant="outline" onClick={() => refetch()}>
            Try Again
          </Button>
          <Link to="/products">
            <Button variant="primary">Back to Catalog</Button>
          </Link>
        </div>
      </div>
    );
  }

  const effectivePrice = selectedVariant
    ? parseFloat(String(selectedVariant.current_price))
    : null;

  const originalPrice = selectedVariant
    ? parseFloat(selectedVariant.price)
    : null;

  const isAvailable = selectedVariant?.is_active && selectedVariant.stock > 0;

  const handleAddToCart = async () => {
    if (!selectedVariant) return;

    if (!isAuthenticated) {
      navigate('/login', { state: { from: location } });
      return;
    }

    setAddError(null);

    try {
      await addItemToCart({
        variant_id: selectedVariant.id,
        quantity,
      }).unwrap();

      setAddedNotice(true);
      setTimeout(() => setAddedNotice(false), 4000);
    } catch (err: unknown) {
      if (typeof err === 'object' && err !== null && 'data' in err) {
        const errorData = (err as { data: Record<string, unknown> }).data;
        setAddError(
          typeof errorData.detail === 'string'
            ? errorData.detail
            : 'Unable to add item to cart.'
        );
      } else {
        setAddError('Failed to connect to cart service.');
      }
    }
  };

  return (
    <div className="space-y-8 py-2">
      {/* Navigation Breadcrumb */}
      <nav>
        <Link
          to="/products"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-gray-500 hover:text-brand-600 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Products</span>
        </Link>
      </nav>

      {/* Product Main Showcase */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-10">
        {/* Left Column: Image Gallery */}
        <div className="lg:col-span-7">
          <ProductImageGallery
            images={product.images}
            fallbackUrl={product.featured_image_url}
            productName={product.name}
          />
        </div>

        {/* Right Column: Information & Actions */}
        <div className="lg:col-span-5 space-y-6">
          <div>
            {product.category_detail && (
              <Badge variant="default" size="sm" className="mb-2">
                {product.category_detail.name}
              </Badge>
            )}
            <h1 className="text-2xl sm:text-3xl font-extrabold text-gray-900 dark:text-slate-100 tracking-tight">
              {product.name}
            </h1>
          </div>

          {/* Price and Stock Status */}
          <div className="flex flex-col gap-2 py-3 border-y border-gray-200 dark:border-slate-800">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-baseline gap-2 sm:gap-3">
                {effectivePrice !== null ? (
                  <>
                    <span className="text-2xl sm:text-3xl font-extrabold text-gray-900 dark:text-slate-100 whitespace-nowrap">
                      {formatCurrency(effectivePrice)}
                    </span>
                    {(selectedVariant?.applied_promotion === 'deal' || (selectedVariant?.is_on_discount && originalPrice)) &&
                      originalPrice &&
                      originalPrice > effectivePrice && (
                        <span className="text-sm sm:text-base text-gray-400 dark:text-slate-500 line-through whitespace-nowrap">
                          {formatCurrency(originalPrice)}
                        </span>
                      )}
                    {selectedVariant?.applied_promotion === 'deal' && (
                      <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800 flex items-center gap-1">
                        <span>⚡ Flash Deal</span>
                        {selectedVariant.deal_info?.discount_percentage ? (
                          <span>(-{Math.round(selectedVariant.deal_info.discount_percentage)}%)</span>
                        ) : null}
                      </span>
                    )}
                  </>
                ) : (
                  <span className="text-xl font-bold text-gray-700 dark:text-slate-300">
                    Select a variant
                  </span>
                )}
              </div>

              {selectedVariant && (
                <Badge variant={isAvailable ? 'success' : 'danger'}>
                  {isAvailable
                    ? `${selectedVariant.stock} available`
                    : 'Out of stock'}
                </Badge>
              )}
            </div>

            {selectedVariant?.applied_promotion === 'deal' &&
              selectedVariant.deal_info?.remaining_deal_quantity !== null &&
              selectedVariant.deal_info?.remaining_deal_quantity !== undefined && (
                <p className="text-xs font-semibold text-rose-600 dark:text-rose-400">
                  🔥 Limited stock: Only {selectedVariant.deal_info.remaining_deal_quantity} units remaining at this promotional deal price!
                </p>
              )}
          </div>

          {/* Description */}
          {product.description && (
            <div>
              <h3 className="text-sm font-semibold text-gray-900 dark:text-slate-200 mb-1">
                Description
              </h3>
              <p className="text-sm text-gray-600 dark:text-slate-300 leading-relaxed whitespace-pre-line">
                {product.description}
              </p>
            </div>
          )}

          {/* Variant Selector */}
          <ProductVariantSelector
            variants={product.variants}
            selectedVariant={selectedVariant}
            onSelectVariant={setSelectedVariant}
          />

          {/* Quantity and Add to Cart Section */}
          <div className="space-y-3 pt-4 border-t border-gray-200 dark:border-slate-800">
            {addError && (
              <Alert type="error" title="Could not add to bag">
                {addError}
              </Alert>
            )}

            {addedNotice && (
              <div className="flex flex-wrap items-center justify-between gap-2 p-3 bg-green-50 dark:bg-green-950/30 border border-green-200 dark:border-green-900/50 text-green-800 dark:text-green-200 rounded-lg text-sm">
                <div className="flex items-center gap-2 min-w-0">
                  <Check className="w-5 h-5 text-green-600 dark:text-green-400 flex-shrink-0" />
                  <span>Added to your shopping cart!</span>
                </div>
                <Link to="/cart" className="shrink-0">
                  <Button size="sm" variant="outline" className="text-xs bg-white dark:bg-slate-900 dark:border-slate-700 dark:text-slate-200">
                    View Cart
                  </Button>
                </Link>
              </div>
            )}

            <div className="flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-4">
              <div className="flex items-center self-start border border-gray-300 dark:border-slate-700 rounded-lg overflow-hidden bg-white dark:bg-slate-800">
                <button
                  type="button"
                  disabled={quantity <= 1 || isAddingToCart}
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  className="px-3 py-2 text-gray-600 dark:text-slate-300 hover:bg-gray-100 dark:hover:bg-slate-700 disabled:opacity-30 disabled:cursor-not-allowed"
                  aria-label="Decrease quantity"
                >
                  -
                </button>
                <span className="px-4 py-2 text-sm font-semibold text-gray-800 dark:text-slate-100 min-w-[2.5rem] text-center">
                  {quantity}
                </span>
                <button
                  type="button"
                  disabled={
                    !selectedVariant ||
                    quantity >= selectedVariant.stock ||
                    isAddingToCart
                  }
                  onClick={() => setQuantity((q) => q + 1)}
                  className="px-3 py-2 text-gray-600 dark:text-slate-300 hover:bg-gray-100 dark:hover:bg-slate-700 disabled:opacity-30 disabled:cursor-not-allowed"
                  aria-label="Increase quantity"
                >
                  +
                </button>
              </div>

              <Button
                variant="primary"
                size="lg"
                disabled={!isAvailable || isAddingToCart}
                isLoading={isAddingToCart}
                onClick={handleAddToCart}
                className="flex-1 flex items-center justify-center gap-2"
              >
                <ShoppingCart className="w-5 h-5" />
                <span>
                  {!isAuthenticated
                    ? 'Sign In to Buy'
                    : isAvailable
                    ? 'Add to Cart'
                    : 'Currently Unavailable'}
                </span>
              </Button>
            </div>

            {!isAvailable && (
              <p className="text-xs text-red-500 flex items-center gap-1">
                <AlertCircle className="w-4 h-4" />
                This variant is out of stock. Please choose another option.
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Customer Reviews Section */}
      <ProductReviewsSection
        productId={product.id}
        reviews={product.reviews}
        averageRating={product.average_rating}
        totalReviews={product.total_reviews}
      />
    </div>
  );
};
