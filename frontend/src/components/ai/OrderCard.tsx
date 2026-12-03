import React from 'react';
import { Link } from 'react-router-dom';
import { Package, ChevronRight } from 'lucide-react';
import {
  FulfillmentStatusBadge,
  OrderStatusBadge,
  PaymentStatusBadge,
} from '@/components/orders/OrderStatusBadge';
import type { AIOrderCardData } from '@/types/ai';
import { TrackingInformation } from './TrackingInformation';
import { formatCurrency } from '@/utils/currency';

interface OrderCardProps {
  order: AIOrderCardData;
}

export const OrderCard: React.FC<OrderCardProps> = ({ order }) => {
  const effectiveStatus = order.order_status || order.status || order.current_status;
  const formattedDate = order.order_date
    ? new Date(order.order_date).toLocaleDateString(undefined, {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
      })
    : null;

  return (
    <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900/90 p-3.5 shadow-2xs transition-colors">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-8 h-8 rounded-lg bg-brand-50 dark:bg-brand-950/70 text-brand-600 dark:text-brand-400 flex items-center justify-center flex-shrink-0">
            <Package className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <Link
              to={order.order_uuid ? `/orders/${order.order_uuid}` : '/orders'}
              className="text-sm font-bold text-slate-900 dark:text-slate-100 hover:text-brand-600 dark:hover:text-brand-400 inline-flex items-center gap-1 break-all min-w-0"
            >
              <span className="break-all">{order.order_id}</span>
              <ChevronRight className="w-3.5 h-3.5 shrink-0" />
            </Link>
            {formattedDate && (
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Placed on {formattedDate}
                {order.item_count ? ` • ${order.item_count} item(s)` : ''}
              </p>
            )}
          </div>
        </div>

        {order.total_amount !== undefined && (
          <div className="text-right shrink-0">
            <p className="text-sm font-bold text-slate-900 dark:text-slate-100">
              {formatCurrency(order.total_amount, order.currency)}
            </p>
          </div>
        )}
      </div>

      {/* Status badges */}
      <div className="flex flex-wrap items-center gap-1.5 mt-2.5">
        {effectiveStatus && <OrderStatusBadge status={effectiveStatus} size="sm" />}
        {order.payment_status && <PaymentStatusBadge status={order.payment_status} />}
        {order.shipping_status && <FulfillmentStatusBadge status={order.shipping_status} />}
      </div>

      {/* Tracking details */}
      <TrackingInformation order={order} />
    </div>
  );
};
