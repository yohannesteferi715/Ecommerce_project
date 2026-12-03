import React from 'react';
import { Check, Clock, PackageCheck, Ban, Truck } from 'lucide-react';
import type { FulfillmentStatus, OrderStatus } from '@/types/orders';

interface OrderTimelineProps {
  status: OrderStatus;
  fulfillmentStatus: FulfillmentStatus;
  createdAt: string;
}

export const OrderTimeline: React.FC<OrderTimelineProps> = ({
  status,
  fulfillmentStatus,
}) => {
  if (status === 'cancelled') {
    return (
      <div className="p-4 bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 rounded-lg flex items-center gap-3 text-rose-800 dark:text-rose-200">
        <Ban className="w-5 h-5 flex-shrink-0 text-rose-600 dark:text-rose-400" />
        <div>
          <p className="font-semibold text-sm">Order Cancelled</p>
          <p className="text-xs text-rose-600 dark:text-rose-300">
            This order has been cancelled and any reserved inventory has been returned to stock.
          </p>
        </div>
      </div>
    );
  }

  const steps = [
    {
      id: 'pending',
      label: 'Order Placed',
      icon: Clock,
      completed: true,
      current: status === 'pending' && fulfillmentStatus === 'unfulfilled',
    },
    {
      id: 'confirmed',
      label: 'Confirmed',
      icon: Check,
      completed: status === 'confirmed' || status === 'processing' || status === 'completed',
      current: status === 'confirmed' && fulfillmentStatus === 'unfulfilled',
    },
    {
      id: 'processing',
      label: 'Processing',
      icon: PackageCheck,
      completed:
        status === 'processing' ||
        status === 'completed' ||
        fulfillmentStatus === 'processing' ||
        fulfillmentStatus === 'shipped' ||
        fulfillmentStatus === 'delivered',
      current: status === 'processing' || fulfillmentStatus === 'processing',
    },
    {
      id: 'shipped',
      label: 'Shipped',
      icon: Truck,
      completed: fulfillmentStatus === 'shipped' || fulfillmentStatus === 'delivered',
      current: fulfillmentStatus === 'shipped',
    },
    {
      id: 'delivered',
      label: 'Delivered',
      icon: Check,
      completed: fulfillmentStatus === 'delivered',
      current: fulfillmentStatus === 'delivered',
    },
  ];

  return (
    <div className="py-3 sm:py-4">
      {/* Vertical Stepper on Narrow Mobile (< 640px) */}
      <div className="flex flex-col gap-3 sm:hidden">
        {steps.map((step, index) => {
          const Icon = step.icon;
          return (
            <div key={step.id} className="flex items-center gap-3 relative">
              {index < steps.length - 1 && (
                <div className="absolute left-4 top-8 -bottom-3 w-0.5 bg-gray-200 dark:bg-slate-700" />
              )}
              <div
                className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold shrink-0 relative z-10 transition-colors ${
                  step.completed
                    ? 'bg-brand-600 text-white'
                    : 'bg-gray-100 dark:bg-slate-800 text-gray-400 dark:text-slate-500 border-2 border-gray-200 dark:border-slate-700'
                }`}
              >
                <Icon className="w-4 h-4" />
              </div>
              <span
                className={`text-sm ${
                  step.completed ? 'text-gray-900 dark:text-slate-100 font-semibold' : 'text-gray-500 dark:text-slate-400'
                }`}
              >
                {step.label}
              </span>
            </div>
          );
        })}
      </div>

      {/* Horizontal 5-Step Grid on sm+ (>= 640px) */}
      <div className="hidden sm:grid grid-cols-5 gap-2 relative">
        {/* Connecting line behind */}
        <div className="absolute top-4 left-6 right-6 h-0.5 bg-gray-200 dark:bg-slate-700 -z-0" />

        {steps.map((step) => {
          const Icon = step.icon;
          return (
            <div key={step.id} className="flex flex-col items-center text-center relative z-10 min-w-0">
              <div
                className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold transition-colors ${
                  step.completed
                    ? 'bg-brand-600 text-white'
                    : 'bg-gray-100 dark:bg-slate-800 text-gray-400 dark:text-slate-500 border-2 border-gray-200 dark:border-slate-700'
                }`}
              >
                <Icon className="w-4 h-4" />
              </div>
              <span
                className={`mt-2 text-xs font-medium break-words ${
                  step.completed ? 'text-gray-900 dark:text-slate-100 font-semibold' : 'text-gray-400 dark:text-slate-500'
                }`}
              >
                {step.label}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
};
