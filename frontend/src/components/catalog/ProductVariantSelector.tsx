import React from 'react';
import type { ProductVariant } from '@/types/catalog';
import { Badge } from '@/components/ui/Badge';
import { formatCurrency } from '@/utils/currency';

interface ProductVariantSelectorProps {
  variants: ProductVariant[];
  selectedVariant: ProductVariant | null;
  onSelectVariant: (variant: ProductVariant) => void;
}

export const ProductVariantSelector: React.FC<ProductVariantSelectorProps> = ({
  variants,
  selectedVariant,
  onSelectVariant,
}) => {
  if (variants.length === 0) {
    return (
      <div className="text-sm text-gray-500 py-2">
        No purchasable variants available.
      </div>
    );
  }

  const formatVariantLabel = (v: ProductVariant) => {
    if (v.variant_attributes && v.variant_attributes.length > 0) {
      return v.variant_attributes
        .map((a) => `${a.attribute_name}: ${a.value_display}`)
        .join(', ');
    }
    return v.sku || `Variant #${v.id}`;
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label className="text-sm font-semibold text-gray-900 dark:text-slate-200">
          Available Options & Variants
        </label>
        {selectedVariant && (
          <span className="text-xs text-gray-500 dark:text-slate-400">
            SKU: <span className="font-mono text-gray-700 dark:text-slate-300">{selectedVariant.sku}</span>
          </span>
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        {variants.map((v) => {
          const isSelected = selectedVariant?.id === v.id;
          const isAvailable = v.is_active && v.stock > 0;

          return (
            <button
              key={v.id}
              type="button"
              disabled={!v.is_active}
              onClick={() => onSelectVariant(v)}
              className={`p-3 rounded-xl border text-left transition-all relative flex flex-col justify-between gap-1.5 ${
                isSelected
                  ? 'border-brand-600 dark:border-brand-500 ring-2 ring-brand-200 dark:ring-brand-900 bg-brand-50/40 dark:bg-brand-950/40'
                  : 'border-gray-200 dark:border-slate-800 hover:border-gray-300 dark:hover:border-slate-700 bg-white dark:bg-slate-900'
              } ${!v.is_active ? 'opacity-40 cursor-not-allowed bg-gray-50 dark:bg-slate-800' : ''}`}
            >
              <div className="flex items-start justify-between gap-2 min-w-0">
                <span className="font-medium text-xs sm:text-sm text-gray-900 dark:text-slate-100 min-w-0 break-words">
                  {formatVariantLabel(v)}
                </span>
                <Badge
                  variant={isAvailable ? 'success' : 'danger'}
                  size="sm"
                >
                  {isAvailable ? `${v.stock} in stock` : 'Out of stock'}
                </Badge>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-baseline gap-2">
                  <span className="font-bold text-sm text-gray-900 dark:text-slate-100 whitespace-nowrap">
                    {formatCurrency(v.current_price)}
                  </span>
                  {(v.applied_promotion === 'deal' || (v.is_on_discount && v.discount_price)) && (
                    <span className="text-xs text-gray-400 dark:text-slate-500 line-through whitespace-nowrap">
                      {formatCurrency(v.price)}
                    </span>
                  )}
                </div>
                {v.applied_promotion === 'deal' && (
                  <span className="text-[11px] font-bold px-2 py-0.5 rounded-md bg-rose-50 text-rose-700 border border-rose-200">
                    Deal Sale
                  </span>
                )}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
};
