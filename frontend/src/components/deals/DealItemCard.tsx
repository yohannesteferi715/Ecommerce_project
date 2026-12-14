import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, CheckCircle2, Flame, ShoppingBag, Sparkles } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import type { DealItem } from '@/types/deals';
import { formatCurrency } from '@/utils/currency';

interface DealItemCardProps {
  item: DealItem;
  dealStatus: string;
  onAddToCart?: () => void;
  isAddingToCart?: boolean;
  justAdded?: boolean;
}

export const DealItemCard: React.FC<DealItemCardProps> = ({
  item,
  dealStatus,
  onAddToCart,
  isAddingToCart = false,
  justAdded = false,
}) => {
  const {
    variant,
    deal_price,
    remaining_quantity,
    quantity_limit,
    quantity_sold,
    discount_percentage,
    is_sold_out,
  } = item;

  const regularPrice = parseFloat(variant.regular_price);
  const dealPrice = parseFloat(deal_price);
  const savings = regularPrice > dealPrice ? regularPrice - dealPrice : 0;
  const pctOff = Math.round(discount_percentage);
  const claimedPct =
    quantity_limit && quantity_limit > 0
      ? Math.min(100, Math.round(((quantity_sold || 0) / quantity_limit) * 100))
      : 0;
  const isLowStock = remaining_quantity !== null && remaining_quantity > 0 && remaining_quantity <= 10;
  const canClaimNow = dealStatus === 'ACTIVE' && !is_sold_out && variant.stock > 0;

  return (
    <Card className="group flex flex-col h-full overflow-hidden border border-slate-200/90 dark:border-slate-800 hover:border-rose-400/70 dark:hover:border-rose-500/60 hover:shadow-xl hover:-translate-y-0.5 transition-all duration-300 rounded-2xl bg-white dark:bg-slate-900">
      {/* Product Image */}
      <Link
        to={`/products/${variant.product_slug}`}
        className="relative aspect-square w-full bg-gradient-to-br from-slate-100 to-slate-50 dark:from-slate-800 dark:to-slate-900 overflow-hidden block"
      >
        {variant.image_url ? (
          <img
            src={variant.image_url}
            alt={variant.product_name}
            loading="lazy"
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-slate-400 text-xs">
            No image available
          </div>
        )}

        <div className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-slate-950/35 to-transparent pointer-events-none" />

        {/* Discount & Savings Badges */}
        <div className="absolute top-2.5 left-2.5 right-2.5 flex items-start justify-between gap-2">
          {pctOff > 0 ? (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-black bg-gradient-to-r from-rose-600 to-orange-500 text-white shadow-md">
              <Flame className="w-3 h-3 fill-current" />
              -{pctOff}% OFF
            </span>
          ) : (
            <span />
          )}

          {savings > 0 && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-emerald-600/95 text-white shadow-md backdrop-blur-sm whitespace-nowrap">
              <Sparkles className="w-3 h-3" />
              Save {formatCurrency(savings)}
            </span>
          )}
        </div>

        {is_sold_out && (
          <div className="absolute inset-0 bg-slate-950/65 backdrop-blur-[2px] flex items-center justify-center">
            <span className="px-3.5 py-1.5 rounded-full text-xs font-extrabold bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700 uppercase tracking-wider shadow-md">
              Deal Quota Sold Out
            </span>
          </div>
        )}
      </Link>

      {/* Card Content */}
      <div className="p-4 flex flex-col flex-1 justify-between gap-3.5 min-w-0">
        <div className="space-y-2 min-w-0">
          <Link
            to={`/products/${variant.product_slug}`}
            className="font-bold text-sm text-slate-900 dark:text-slate-100 hover:text-rose-600 dark:hover:text-rose-400 transition-colors line-clamp-2 block"
          >
            {variant.product_name}
          </Link>

          {variant.attributes_summary && variant.attributes_summary.length > 0 && (
            <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-1">
              {variant.attributes_summary.map((a) => `${a.attribute}: ${a.value}`).join(' · ')}
            </p>
          )}

          {/* Pricing Priority Display */}
          <div className="pt-0.5 flex flex-wrap items-baseline gap-2">
            <span className="text-lg sm:text-xl font-extrabold text-rose-600 dark:text-rose-400 whitespace-nowrap">
              {formatCurrency(dealPrice)}
            </span>
            {regularPrice > dealPrice && (
              <span className="text-xs font-medium text-slate-400 dark:text-slate-500 line-through whitespace-nowrap">
                {formatCurrency(regularPrice)}
              </span>
            )}
          </div>

          {/* Limited Quantity Indicator */}
          {quantity_limit !== null && (
            <div className="pt-1 space-y-1.5">
              <div className="flex items-center justify-between text-[11px] font-semibold">
                <span className={isLowStock ? 'text-amber-600 dark:text-amber-400' : 'text-slate-500 dark:text-slate-400'}>
                  {isLowStock ? 'Selling fast' : `${claimedPct}% claimed`}
                </span>
                <span className="text-slate-700 dark:text-slate-300">
                  {remaining_quantity !== null ? `${remaining_quantity} left` : 'Available'}
                </span>
              </div>
              <div className="w-full h-1.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-amber-500 via-rose-500 to-pink-600 rounded-full transition-all duration-300"
                  style={{ width: `${Math.max(claimedPct, 4)}%` }}
                />
              </div>
            </div>
          )}
        </div>

        {/* Action Button */}
        <div className="pt-2.5 border-t border-slate-100 dark:border-slate-800">
          {canClaimNow && onAddToCart ? (
            <button
              type="button"
              onClick={onAddToCart}
              disabled={isAddingToCart}
              className={`w-full inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl text-xs sm:text-sm font-bold text-white shadow-sm transition-all disabled:opacity-50 disabled:cursor-not-allowed ${
                justAdded
                  ? 'bg-emerald-600 hover:bg-emerald-700'
                  : 'bg-gradient-to-r from-rose-600 to-brand-600 hover:from-rose-500 hover:to-brand-500'
              }`}
            >
              {justAdded ? (
                <>
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Added to Cart!</span>
                </>
              ) : (
                <>
                  <ShoppingBag className="w-3.5 h-3.5" />
                  <span>Claim Deal</span>
                </>
              )}
            </button>
          ) : canClaimNow ? (
            <Link
              to={`/products/${variant.product_slug}`}
              className="w-full inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl text-xs sm:text-sm font-bold text-white bg-gradient-to-r from-rose-600 to-brand-600 hover:from-rose-500 hover:to-brand-500 shadow-sm transition-all"
            >
              <ShoppingBag className="w-3.5 h-3.5" />
              <span>Claim Deal</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          ) : (
            <Link
              to={`/products/${variant.product_slug}`}
              className="w-full inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors"
            >
              <span>View Details</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          )}
        </div>
      </div>
    </Card>
  );
};
