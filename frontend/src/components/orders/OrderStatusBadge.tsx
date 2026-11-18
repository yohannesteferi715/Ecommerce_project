import React from 'react';
import type { FulfillmentStatus, OrderStatus, PaymentStatus } from '@/types/orders';

interface OrderStatusBadgeProps {
  status: OrderStatus;
  size?: 'sm' | 'md';
}

export const OrderStatusBadge: React.FC<OrderStatusBadgeProps> = ({
  status,
  size = 'md',
}) => {
  const sizeClasses = size === 'sm' ? 'px-2 py-0.5 text-xs' : 'px-2.5 py-1 text-xs font-semibold';

  switch (status) {
    case 'pending':
      return (
        <span
          className={`inline-flex items-center rounded-full bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800/70 ${sizeClasses}`}
        >
          Pending
        </span>
      );
    case 'confirmed':
      return (
        <span
          className={`inline-flex items-center rounded-full bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800/70 ${sizeClasses}`}
        >
          Confirmed
        </span>
      );
    case 'processing':
      return (
        <span
          className={`inline-flex items-center rounded-full bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800/70 ${sizeClasses}`}
        >
          Processing
        </span>
      );
    case 'completed':
      return (
        <span
          className={`inline-flex items-center rounded-full bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/70 ${sizeClasses}`}
        >
          Completed
        </span>
      );
    case 'cancelled':
      return (
        <span
          className={`inline-flex items-center rounded-full bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800/70 ${sizeClasses}`}
        >
          Cancelled
        </span>
      );
    default:
      return (
        <span
          className={`inline-flex items-center rounded-full bg-gray-50 dark:bg-slate-800 text-gray-700 dark:text-slate-300 border border-gray-200 dark:border-slate-700 ${sizeClasses}`}
        >
          {status}
        </span>
      );
  }
};

interface PaymentStatusBadgeProps {
  status: PaymentStatus;
}

export const PaymentStatusBadge: React.FC<PaymentStatusBadgeProps> = ({ status }) => {
  switch (status) {
    case 'paid':
      return (
        <span className="inline-flex items-center px-2 py-0.5 text-xs font-medium rounded bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/70">
          Paid
        </span>
      );
    case 'unpaid':
    case 'pending':
      return (
        <span className="inline-flex items-center px-2 py-0.5 text-xs font-medium rounded bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800/70">
          Payment Pending
        </span>
      );
    case 'failed':
      return (
        <span className="inline-flex items-center px-2 py-0.5 text-xs font-medium rounded bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800/70">
          Payment Failed
        </span>
      );
    case 'refunded':
      return (
        <span className="inline-flex items-center px-2 py-0.5 text-xs font-medium rounded bg-purple-50 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300 border border-purple-200 dark:border-purple-800/70">
          Refunded
        </span>
      );
    default:
      return null;
  }
};

interface FulfillmentStatusBadgeProps {
  status: FulfillmentStatus;
}

export const FulfillmentStatusBadge: React.FC<FulfillmentStatusBadgeProps> = ({ status }) => {
  switch (status) {
    case 'delivered':
      return (
        <span className="inline-flex items-center px-2 py-0.5 text-xs font-medium rounded bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/70">
          Delivered
        </span>
      );
    case 'shipped':
      return (
        <span className="inline-flex items-center px-2 py-0.5 text-xs font-medium rounded bg-sky-50 dark:bg-sky-950/60 text-sky-700 dark:text-sky-300 border border-sky-200 dark:border-sky-800/70">
          Shipped
        </span>
      );
    case 'processing':
      return (
        <span className="inline-flex items-center px-2 py-0.5 text-xs font-medium rounded bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800/70">
          Processing
        </span>
      );
    case 'unfulfilled':
    default:
      return (
        <span className="inline-flex items-center px-2 py-0.5 text-xs font-medium rounded bg-gray-50 dark:bg-slate-800 text-gray-700 dark:text-slate-300 border border-gray-200 dark:border-slate-700">
          Unfulfilled
        </span>
      );
  }
};
