import React from 'react';
import { Link } from 'react-router-dom';
import { Eye, Flame, Star, Tag } from 'lucide-react';
import type { ProductListItem } from '@/types/catalog';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { formatCurrency, formatPriceRange } from '@/utils/currency';

interface ProductCardProps {
  product: ProductListItem;
}

export const ProductCard: React.FC<ProductCardProps> = ({ product }) => {
  const discountPct = Math.round(product.discount_percentage || 0);
  const hasDiscount = discountPct > 0;
  const isDeal = product.applied_promotion === 'deal';

  const renderPrice = () => {
    const priceText = formatPriceRange(product.min_price, product.max_price, 'ETB');
    const originalPriceNum =
      product.original_min_price !== null && product.original_min_price !== undefined
        ? parseFloat(String(product.original_min_price))
        : NaN;
    const minPriceNum =
      product.min_price !== null && product.min_price !== undefined
        ? parseFloat(String(product.min_price))
        : NaN;
    const showStrikethrough =
      hasDiscount && Number.isFinite(originalPriceNum) && Number.isFinite(minPriceNum) && originalPriceNum > minPriceNum;

    if (priceText) {
      return (
        <div className="space-y-0.5">
          <span
            className={`font-bold text-sm sm:text-base break-words block ${
              hasDiscount ? 'text-rose-600 dark:text-rose-400' : 'text-gray-900 dark:text-slate-100'
            }`}
          >
            {priceText}
          </span>
          {showStrikethrough && (
            <span className="text-[11px] font-medium text-gray-400 dark:text-slate-500 line-through block">
              {formatCurrency(originalPriceNum)}
            </span>
          )}
        </div>
      );
    }
    return <span className="text-sm text-gray-500 dark:text-slate-400">View pricing</span>;
  };

  return (
    <Card className="group flex flex-col h-full hover:shadow-lg transition-all duration-200 border-gray-200 dark:border-slate-800 hover:border-brand-300 dark:hover:border-brand-500">
      <Link to={`/products/${product.slug}`} className="flex flex-col h-full">
        {/* Product Image Container */}
        <div className="relative aspect-square w-full bg-gray-100 dark:bg-slate-800 overflow-hidden">
          {product.featured_image_url ? (
            <img
              src={product.featured_image_url}
              alt={product.name}
              loading="lazy"
              className="w-full h-full object-cover object-center group-hover:scale-105 transition-transform duration-300"
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center text-gray-400 dark:text-slate-500 bg-gray-50 dark:bg-slate-800">
              <span className="text-xs">No image available</span>
            </div>
          )}

          {/* Top Overlay Badges */}
          <div className="absolute top-2.5 left-2.5 right-2.5 flex items-start justify-between gap-2">
            {product.category_name ? (
              <Badge
                variant="default"
                size="sm"
                className="max-w-[60%] truncate bg-white/90 dark:bg-slate-900/90 backdrop-blur-sm shadow-sm text-gray-800 dark:text-slate-200 border-gray-200/80 dark:border-slate-700/80"
              >
                {product.category_name}
              </Badge>
            ) : (
              <span />
            )}

            {hasDiscount && (
              <span
                className={`shrink-0 inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-black text-white shadow-md ${
                  isDeal
                    ? 'bg-gradient-to-r from-rose-600 to-orange-500'
                    : 'bg-rose-600'
                }`}
              >
                {isDeal ? <Flame className="w-3 h-3 fill-current" /> : <Tag className="w-3 h-3" />}
                -{discountPct}% OFF
              </span>
            )}
          </div>
        </div>

        {/* Content */}
        <div className="p-4 flex flex-col flex-1 justify-between gap-3">
          <div>
            <h3 className="font-semibold text-gray-900 dark:text-slate-100 text-sm group-hover:text-brand-600 dark:group-hover:text-brand-400 transition-colors line-clamp-2">
              {product.name}
            </h3>

            {/* Rating & Views */}
            <div className="flex items-center gap-3 mt-1.5 text-xs text-gray-500 dark:text-slate-400">
              <div className="flex items-center gap-1 text-amber-500">
                <Star className="w-3.5 h-3.5 fill-current" />
                <span className="font-medium text-gray-700 dark:text-slate-300">
                  {product.average_rating ? product.average_rating.toFixed(1) : 'New'}
                </span>
              </div>
              <span className="text-gray-300 dark:text-slate-600">•</span>
              <div className="flex items-center gap-1 text-gray-400 dark:text-slate-500">
                <Eye className="w-3.5 h-3.5" />
                <span>{product.views_count}</span>
              </div>
            </div>
          </div>

          {/* Pricing & CTA */}
          <div className="pt-2.5 border-t border-gray-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
            <div className="min-w-0">{renderPrice()}</div>
            <span className="shrink-0 text-xs font-medium px-2.5 py-1 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 group-hover:bg-brand-600 group-hover:text-white dark:group-hover:bg-brand-600 transition-colors">
              View Item
            </span>
          </div>
        </div>
      </Link>
    </Card>
  );
};
