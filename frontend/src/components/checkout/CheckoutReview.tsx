import React from 'react';
import type { Cart } from '@/types/cart';
import { Card, CardBody, CardHeader } from '@/components/ui/Card';
import { ShoppingBag, Truck, ShieldCheck } from 'lucide-react';

interface CheckoutReviewProps {
  cart: Cart;
}

export const CheckoutReview: React.FC<CheckoutReviewProps> = ({ cart }) => {
  return (
    <Card>
      <CardHeader className="flex items-center gap-2">
        <ShoppingBag className="w-5 h-5 text-brand-600 dark:text-brand-400" />
        <h3 className="font-bold text-gray-900 dark:text-slate-100 text-base">Items in Order ({cart.total_units})</h3>
      </CardHeader>

      <CardBody className="space-y-4">
        {/* Items summary */}
        <div className="divide-y divide-gray-100 dark:divide-slate-800 max-h-72 overflow-y-auto pr-1">
          {cart.items.map((item) => (
            <div key={item.id} className="py-2.5 flex items-center justify-between text-sm">
              <div className="space-y-0.5">
                <p className="font-medium text-gray-900 dark:text-slate-100">{item.variant.product_name}</p>
                <p className="text-xs text-gray-500 dark:text-slate-400">
                  Qty: {item.quantity} × ${parseFloat(item.unit_price).toFixed(2)}
                </p>
              </div>
              <span className="font-semibold text-gray-900 dark:text-slate-100">
                ${parseFloat(item.line_total).toFixed(2)}
              </span>
            </div>
          ))}
        </div>

        {/* Financial Breakdown (Server authoritative) */}
        <div className="space-y-2 pt-3 border-t border-gray-100 dark:border-slate-800 text-sm">
          <div className="flex justify-between text-gray-600 dark:text-slate-400">
            <span>Items Subtotal</span>
            <span className="font-medium text-gray-900 dark:text-slate-100">
              ${parseFloat(cart.subtotal).toFixed(2)}
            </span>
          </div>

          <div className="flex justify-between text-gray-600 dark:text-slate-400">
            <span className="flex items-center gap-1">
              <Truck className="w-3.5 h-3.5 text-gray-400 dark:text-slate-500" />
              Standard Delivery
            </span>
            <span className="text-green-600 dark:text-emerald-400 font-medium">Free</span>
          </div>

          <div className="flex justify-between text-gray-600 dark:text-slate-400">
            <span>Estimated Taxes</span>
            <span className="text-gray-900 dark:text-slate-100">$0.00</span>
          </div>

          <div className="flex justify-between text-base font-bold text-gray-900 dark:text-slate-100 pt-2 border-t border-gray-100 dark:border-slate-800">
            <span>Payable Total</span>
            <span className="text-xl text-brand-600 dark:text-brand-400">
              ${parseFloat(cart.subtotal).toFixed(2)}
            </span>
          </div>
        </div>

        <div className="p-3 bg-gray-50 dark:bg-slate-800/60 rounded-lg border border-gray-200 dark:border-slate-700/60 text-xs text-gray-500 dark:text-slate-400 space-y-1">
          <div className="flex items-center gap-1.5 font-semibold text-gray-700 dark:text-slate-200">
            <ShieldCheck className="w-4 h-4 text-brand-600 dark:text-brand-400" />
            <span>Server-Authoritative Pricing</span>
          </div>
          <p>
            Your order total is recalculated and verified authoritatively inside the database transaction upon submission.
          </p>
        </div>
      </CardBody>
    </Card>
  );
};
