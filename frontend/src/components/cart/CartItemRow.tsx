import React from 'react';
import { Trash2, AlertTriangle, AlertCircle } from 'lucide-react';
import type { CartItem } from '@/types/cart';
import { Badge } from '@/components/ui/Badge';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import { formatCurrency } from '@/utils/currency';

interface CartItemRowProps {
  item: CartItem;
  onUpdateQuantity: (itemId: number, newQty: number) => void;
  onRemoveItem: (itemId: number) => void;
  isUpdating?: boolean;
  isRemoving?: boolean;
}

export const CartItemRow: React.FC<CartItemRowProps> = ({
  item,
  onUpdateQuantity,
  onRemoveItem,
  isUpdating = false,
  isRemoving = false,
}) => {
  const { variant, quantity, unit_price, line_total, availability } = item;
  const isBusy = isUpdating || isRemoving;

  const maxAllowed = availability.stock;
  const isExceedingStock = quantity > availability.stock;
  const isUnavailable = !availability.available;

  return (
    <div
      className={`p-4 sm:p-5 bg-white dark:bg-slate-900 rounded-xl border transition-all ${
        isUnavailable
          ? 'border-red-200 dark:border-red-900/60 bg-red-50/20 dark:bg-red-950/20'
          : isExceedingStock
          ? 'border-amber-200 dark:border-amber-900/60 bg-amber-50/20 dark:bg-amber-950/20'
          : 'border-gray-200 dark:border-slate-800 shadow-sm'
      }`}
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        {/* Item details */}
        <div className="flex-1 min-w-0 space-y-1">
          <div className="flex items-center gap-2 flex-wrap">
            <h4 className="font-semibold text-gray-900 dark:text-slate-100 text-base">
              {variant.product_name}
            </h4>
            {isUnavailable ? (
              <Badge variant="danger" size="sm">
                Unavailable
              </Badge>
            ) : isExceedingStock ? (
              <Badge variant="warning" size="sm">
                Only {availability.stock} left in stock
              </Badge>
            ) : (
              <Badge variant="success" size="sm">
                In Stock
              </Badge>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-gray-500 dark:text-slate-400">
            <span className="break-all">
              SKU: <span className="font-mono text-gray-700 dark:text-slate-300">{variant.sku}</span>
            </span>
            <span className="hidden sm:inline">•</span>
            <span className="whitespace-nowrap">Unit: {formatCurrency(unit_price)}</span>
            {item.applied_promotion === 'deal' && (
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800">
                ⚡ {item.deal_name || 'Deal Applied'}
              </span>
            )}
          </div>

          {/* Warnings */}
          {isUnavailable && (
            <p className="text-xs text-red-600 dark:text-red-400 flex items-center gap-1 mt-1">
              <AlertCircle className="w-3.5 h-3.5 flex-shrink-0" />
              This item is no longer available and must be removed before checkout.
            </p>
          )}
          {!isUnavailable && isExceedingStock && (
            <p className="text-xs text-amber-600 dark:text-amber-400 flex items-center gap-1 mt-1">
              <AlertTriangle className="w-3.5 h-3.5 flex-shrink-0" />
              Requested quantity exceeds available stock ({availability.stock}).
            </p>
          )}
        </div>

        {/* Controls: Quantity stepper, Line Total & Remove */}
        <div className="flex flex-wrap items-center justify-between sm:justify-end gap-3 sm:gap-6 pt-2 sm:pt-0 border-t sm:border-t-0 border-gray-100 dark:border-slate-800">
          {/* Quantity Stepper */}
          <div className="flex items-center border border-gray-300 dark:border-slate-700 rounded-lg overflow-hidden bg-white dark:bg-slate-800">
            <button
              type="button"
              disabled={quantity <= 1 || isBusy}
              onClick={() => onUpdateQuantity(item.id, quantity - 1)}
              className="px-2.5 py-1 text-gray-600 dark:text-slate-300 hover:bg-gray-100 dark:hover:bg-slate-700 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
              aria-label="Decrease quantity"
            >
              -
            </button>
            <span className="px-3 py-1 text-sm font-semibold text-gray-800 dark:text-slate-100 min-w-[2rem] text-center">
              {isUpdating ? <LoadingSpinner size="sm" /> : quantity}
            </span>
            <button
              type="button"
              disabled={quantity >= maxAllowed || isBusy}
              onClick={() => onUpdateQuantity(item.id, quantity + 1)}
              className="px-2.5 py-1 text-gray-600 dark:text-slate-300 hover:bg-gray-100 dark:hover:bg-slate-700 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
              aria-label="Increase quantity"
            >
              +
            </button>
          </div>

          {/* Line Total */}
          <div className="text-right sm:min-w-[6.5rem]">
            <span className="font-bold text-base text-gray-900 dark:text-slate-100 whitespace-nowrap">
              {formatCurrency(line_total)}
            </span>
            <p className="text-[11px] text-gray-400">total</p>
          </div>

          {/* Remove Item Button */}
          <button
            type="button"
            disabled={isBusy}
            onClick={() => onRemoveItem(item.id)}
            className="p-2 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors disabled:opacity-40"
            title="Remove item"
            aria-label={`Remove ${variant.product_name} from cart`}
          >
            {isRemoving ? (
              <LoadingSpinner size="sm" className="text-red-600" />
            ) : (
              <Trash2 className="w-4 h-4" />
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
