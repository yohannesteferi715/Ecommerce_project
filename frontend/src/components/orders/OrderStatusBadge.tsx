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
          className={`inline-flex items-center rounded-full bg-amber-50 text-amber-700 border border-amber-200 ${sizeClasses}`}
        >
          Pending
        </span>
      );
    case 'confirmed':
      return (
        <span
          className={`inline-flex items-center rounded-full bg-blue-50 text-blue-700 border border-blue-200 ${sizeClasses}`}
        >
          Confirmed
        </span>
      );
    case 'processing':
      return (
        <span
          className={`inline-flex items-center rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200 ${sizeClasses}`}
        >
          Processing
        </span>
      );
    case 'completed':
      return (
        <span
          className={`inline-flex items-center rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 ${sizeClasses}`}
        >
          Completed
        </span>
      );
    case 'cancelled':
      return (
        <span
          className={`inline-flex items-center rounded-full bg-rose-50 text-rose-700 border border-rose-200 ${sizeClasses}`}
        >
          Cancelled
        </span>
      );
    default:
      return (
        <span
          className={`inline-flex items-center rounded-full bg-gray-50 text-gray-700 border border-gray-200 ${sizeClasses}`}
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
        <span className="inline-flex items-center px-2 py-0.5 text-xs font-medium rounded bg-emerald-50 text-emerald-700 border border-emerald-200">
          Paid
        </span>
      );
    case 'unpaid':
    case 'pending':
      return (
        <span className="inline-flex items-center px-2 py-0.5 text-xs font-medium rounded bg-amber-50 text-amber-700 border border-amber-200">
          Payment Pending
        </span>
      );
    case 'failed':
      return (
        <span className="inline-flex items-center px-2 py-0.5 text-xs font-medium rounded bg-rose-50 text-rose-700 border border-rose-200">
          Payment Failed
        </span>
      );
    case 'refunded':
      return (
        <span className="inline-flex items-center px-2 py-0.5 text-xs font-medium rounded bg-purple-50 text-purple-700 border border-purple-200">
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
        <span className="inline-flex items-center px-2 py-0.5 text-xs font-medium rounded bg-emerald-50 text-emerald-700 border border-emerald-200">
          Delivered
        </span>
      );
    case 'shipped':
      return (
        <span className="inline-flex items-center px-2 py-0.5 text-xs font-medium rounded bg-sky-50 text-sky-700 border border-sky-200">
          Shipped
        </span>
      );
    case 'processing':
      return (
        <span className="inline-flex items-center px-2 py-0.5 text-xs font-medium rounded bg-indigo-50 text-indigo-700 border border-indigo-200">
          Processing
        </span>
      );
    case 'unfulfilled':
    default:
      return (
        <span className="inline-flex items-center px-2 py-0.5 text-xs font-medium rounded bg-gray-50 text-gray-700 border border-gray-200">
          Unfulfilled
        </span>
      );
  }
};
