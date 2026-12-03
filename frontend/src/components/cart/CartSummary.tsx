import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ShieldCheck, Trash2, AlertTriangle } from 'lucide-react';
import type { Cart } from '@/types/cart';
import { Card, CardBody, CardHeader } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { formatCurrency } from '@/utils/currency';

interface CartSummaryProps {
  cart: Cart;
  onClearCart: () => void;
  isClearing?: boolean;
}

export const CartSummary: React.FC<CartSummaryProps> = ({
  cart,
  onClearCart,
  isClearing = false,
}) => {
  const hasUnavailableItems = cart.items.some(
    (item) => !item.availability.available || item.quantity > item.availability.stock
  );

  const isEmpty = cart.items.length === 0;

  return (
    <Card className="sticky top-24">
      <CardHeader>
        <h3 className="text-lg font-bold text-gray-900 dark:text-slate-100">Order Summary</h3>
      </CardHeader>

      <CardBody className="space-y-4">
        {/* Breakdown */}
        <div className="space-y-2.5 text-sm text-gray-600 dark:text-slate-300">
          <div className="flex items-center justify-between">
            <span>Distinct Items</span>
            <span className="font-semibold text-gray-900 dark:text-slate-100">{cart.item_count}</span>
          </div>

          <div className="flex items-center justify-between">
            <span>Total Units</span>
            <span className="font-semibold text-gray-900 dark:text-slate-100">{cart.total_units}</span>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-gray-100 dark:border-slate-800 text-base font-bold text-gray-900 dark:text-slate-100">
            <span>Provisional Subtotal</span>
            <span className="text-lg sm:text-xl text-brand-600 dark:text-brand-400 whitespace-nowrap">
              {formatCurrency(cart.subtotal)}
            </span>
          </div>
        </div>

        {/* Informational notice */}
        <p className="text-xs text-gray-400 dark:text-slate-400 bg-gray-50 dark:bg-slate-800/80 p-2.5 rounded-lg border border-gray-100 dark:border-slate-800">
          Taxes, shipping options, and final total are computed authoritatively by the server at checkout.
        </p>

        {hasUnavailableItems && (
          <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700 flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 flex-shrink-0 mt-0.5" />
            <span>
              Some items in your cart are currently out of stock or exceed inventory. Please update quantities before checking out.
            </span>
          </div>
        )}

        {/* Actions */}
        <div className="space-y-2 pt-2">
          {isEmpty || hasUnavailableItems ? (
            <Button
              variant="primary"
              size="lg"
              disabled
              className="w-full flex items-center justify-center gap-2"
            >
              <span>Proceed to Checkout</span>
              <ArrowRight className="w-4 h-4" />
            </Button>
          ) : (
            <Link to="/checkout" className="block w-full">
              <Button
                variant="primary"
                size="lg"
                className="w-full flex items-center justify-center gap-2"
              >
                <span>Proceed to Checkout</span>
                <ArrowRight className="w-4 h-4" />
              </Button>
            </Link>
          )}

          {!isEmpty && (
            <Button
              variant="outline"
              size="sm"
              onClick={onClearCart}
              isLoading={isClearing}
              className="w-full text-xs text-gray-500 hover:text-red-600 flex items-center justify-center gap-1.5"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Clear Entire Cart</span>
            </Button>
          )}
        </div>

        {/* Trust badge */}
        <div className="pt-2 flex items-center justify-center gap-1.5 text-xs text-gray-400">
          <ShieldCheck className="w-4 h-4 text-green-500" />
          <span>Server-verified transactional inventory</span>
        </div>
      </CardBody>
    </Card>
  );
};
