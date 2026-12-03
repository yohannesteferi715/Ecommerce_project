import React, { useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import {
  ArrowLeft,
  ShoppingBag,
  CreditCard,
  Truck,
  MapPin,
  Clock,
  CheckCircle2,
  AlertCircle,
  Package,
  Printer,
  XCircle,
  RefreshCw,
  AlertTriangle,
} from 'lucide-react';
import { useGetAdminOrderDetailQuery, useTransitionOrderStatusMutation, useCancelAdminOrderMutation } from '@/services/adminApi';
import type { OrderStatus, FulfillmentStatus } from '@/types/orders';
import { formatCurrency } from '@/utils/currency';

const STATUS_BADGE: Record<OrderStatus, { bg: string; label: string }> = {
  pending: { bg: 'bg-amber-50 text-amber-700 dark:bg-amber-950/50 dark:text-amber-400', label: 'Pending' },
  confirmed: { bg: 'bg-blue-50 text-blue-700 dark:bg-blue-950/50 dark:text-blue-400', label: 'Confirmed' },
  processing: { bg: 'bg-purple-50 text-purple-700 dark:bg-purple-950/50 dark:text-purple-400', label: 'Processing' },
  completed: { bg: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-400', label: 'Completed' },
  cancelled: { bg: 'bg-red-50 text-red-700 dark:bg-red-950/50 dark:text-red-400', label: 'Cancelled' },
};

export const AdminOrderDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const { data: order, isLoading, error, refetch } = useGetAdminOrderDetailQuery(id || '', {
    skip: !id,
  });

  const [transitionOrderStatus, { isLoading: isTransitioning }] = useTransitionOrderStatusMutation();
  const [cancelOrder, { isLoading: isCancelling }] = useCancelAdminOrderMutation();

  const [cancelModalOpen, setCancelModalOpen] = useState(false);
  const [cancelReason, setCancelReason] = useState('');
  const [actionError, setActionError] = useState<string | null>(null);

  if (isLoading) {
    return (
      <div className="p-16 text-center">
        <RefreshCw className="w-8 h-8 animate-spin mx-auto text-primary-500 mb-2" />
        <p className="text-sm text-neutral-500 dark:text-neutral-400">Loading order details...</p>
      </div>
    );
  }

  if (error || !order) {
    return (
      <div className="p-12 text-center bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl">
        <AlertCircle className="w-10 h-10 text-red-500 mx-auto mb-3" />
        <h3 className="text-lg font-semibold text-neutral-800 dark:text-neutral-200">
          Order Not Found
        </h3>
        <p className="text-sm text-neutral-500 dark:text-neutral-400 mt-1 max-w-sm mx-auto">
          The requested order does not exist or you do not have permission to view it.
        </p>
        <Link
          to="/admin/orders"
          className="mt-4 inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-primary-600 text-white text-sm font-medium hover:bg-primary-700 transition"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Orders
        </Link>
      </div>
    );
  }

  const handleStatusTransition = async (newStatus: OrderStatus) => {
    setActionError(null);
    try {
      await transitionOrderStatus({
        orderId: order.id,
        body: { status: newStatus },
      }).unwrap();
    } catch (err: any) {
      setActionError(err?.data?.error || err?.data?.detail || 'Failed to update order status.');
    }
  };

  const handleFulfillmentTransition = async (newFulfillment: FulfillmentStatus) => {
    setActionError(null);
    if (order.status === 'cancelled') {
      setActionError('Cannot fulfill or deliver a cancelled order.');
      return;
    }
    try {
      await transitionOrderStatus({
        orderId: order.id,
        body: { fulfillment_status: newFulfillment },
      }).unwrap();
    } catch (err: any) {
      setActionError(err?.data?.error || err?.data?.detail || 'Failed to update fulfillment status.');
    }
  };

  const handleConfirmCancel = async () => {
    setActionError(null);
    try {
      await cancelOrder({
        orderId: order.id,
        reason: cancelReason || 'Cancelled by store administrator',
      }).unwrap();
      setCancelModalOpen(false);
      setCancelReason('');
    } catch (err: any) {
      setActionError(err?.data?.error || err?.data?.detail || 'Failed to cancel order.');
    }
  };

  const statusBadge = STATUS_BADGE[order.status] || {
    bg: 'bg-neutral-100 text-neutral-700',
    label: order.status,
  };

  const dateFormatted = order.created_at
    ? new Date(order.created_at).toLocaleDateString('en-US', {
        weekday: 'short',
        month: 'short',
        day: 'numeric',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      })
    : '—';

  return (
    <div className="space-y-6 max-w-6xl mx-auto">
      {/* Top Breadcrumb & Action bar */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <Link
            to="/admin/orders"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-neutral-500 dark:text-neutral-400 hover:text-primary-600 dark:hover:text-primary-400 transition mb-2"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to Orders List
          </Link>
          <div className="flex flex-wrap items-center gap-2 sm:gap-3">
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-neutral-900 dark:text-neutral-100 font-mono break-all">
              {order.order_number}
            </h1>
            <span
              className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold shrink-0 ${statusBadge.bg}`}
            >
              {statusBadge.label}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-neutral-500 dark:text-neutral-400 mt-1">
            <span className="inline-flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 shrink-0" />
              <span>Placed on {dateFormatted}</span>
            </span>
            <span className="hidden sm:inline">•</span>
            <span className="font-mono text-neutral-400 break-all">{order.id}</span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-neutral-700 dark:text-neutral-300 hover:bg-neutral-50 dark:hover:bg-neutral-800 transition"
          >
            <Printer className="w-3.5 h-3.5" />
            Print Order
          </button>
          <button
            onClick={() => refetch()}
            className="p-2 rounded-lg border border-neutral-300 dark:border-neutral-700 text-neutral-600 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition"
            title="Refresh order"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
        </div>
      </div>

      {actionError && (
        <div className="p-4 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 text-red-700 dark:text-red-400 text-sm flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" />
          <div>
            <h4 className="font-semibold">Action Error</h4>
            <p className="mt-0.5">{actionError}</p>
          </div>
        </div>
      )}

      {/* Lifecycle Transitions Panel */}
      <div className="bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl p-5 shadow-sm">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-neutral-500 dark:text-neutral-400 mb-4">
          Order Lifecycle Management
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Order Status Stepper & Actions */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-sm font-medium text-neutral-700 dark:text-neutral-300">
                Order Status
              </span>
              <span className="text-xs font-bold uppercase tracking-wider text-primary-600 dark:text-primary-400">
                {order.status}
              </span>
            </div>

            <div className="flex flex-wrap gap-2">
              {order.status === 'pending' && (
                <button
                  onClick={() => handleStatusTransition('confirmed')}
                  disabled={isTransitioning}
                  className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold transition disabled:opacity-50"
                >
                  Confirm Order
                </button>
              )}

              {order.status === 'confirmed' && (
                <button
                  onClick={() => handleStatusTransition('processing')}
                  disabled={isTransitioning}
                  className="px-3 py-1.5 rounded-lg bg-purple-600 hover:bg-purple-700 text-white text-xs font-semibold transition disabled:opacity-50"
                >
                  Start Processing
                </button>
              )}

              {order.status === 'processing' && (
                <button
                  onClick={() => handleStatusTransition('completed')}
                  disabled={isTransitioning}
                  className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold transition disabled:opacity-50"
                >
                  Mark Completed
                </button>
              )}

              {order.status !== 'cancelled' && order.status !== 'completed' && (
                <button
                  onClick={() => setCancelModalOpen(true)}
                  disabled={isCancelling}
                  className="px-3 py-1.5 rounded-lg border border-red-300 dark:border-red-800 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 text-xs font-semibold transition"
                >
                  Cancel Order
                </button>
              )}

              {order.status === 'completed' && (
                <span className="inline-flex items-center gap-1.5 text-xs text-emerald-600 dark:text-emerald-400 font-medium">
                  <CheckCircle2 className="w-4 h-4" />
                  Order successfully completed
                </span>
              )}

              {order.status === 'cancelled' && (
                <span className="inline-flex flex-wrap items-center gap-1.5 text-xs text-red-600 dark:text-red-400 font-medium break-words">
                  <XCircle className="w-4 h-4 shrink-0" />
                  <span>
                    Order cancelled
                    {order.cancellation_reason && ` (${order.cancellation_reason})`}
                  </span>
                </span>
              )}
            </div>
          </div>

          {/* Fulfillment Status Stepper & Actions */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-sm font-medium text-neutral-700 dark:text-neutral-300">
                Fulfillment Status
              </span>
              <span className="text-xs font-bold uppercase tracking-wider text-primary-600 dark:text-primary-400">
                {order.fulfillment_status}
              </span>
            </div>

            <div className="flex flex-wrap gap-2">
              {order.status === 'cancelled' ? (
                <span className="inline-flex items-center gap-1.5 text-xs text-red-600 dark:text-red-400 font-medium bg-red-50 dark:bg-red-950/40 px-3 py-1.5 rounded-lg border border-red-200 dark:border-red-900">
                  <XCircle className="w-4 h-4" />
                  Cancelled orders cannot be fulfilled or delivered
                </span>
              ) : (
                <>
                  {order.fulfillment_status === 'unfulfilled' && (
                    <button
                      onClick={() => handleFulfillmentTransition('processing')}
                      disabled={isTransitioning}
                      className="px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold transition disabled:opacity-50"
                    >
                      Process Packing
                    </button>
                  )}

                  {order.fulfillment_status === 'processing' && (
                    <button
                      onClick={() => handleFulfillmentTransition('shipped')}
                      disabled={isTransitioning}
                      className="px-3 py-1.5 rounded-lg bg-cyan-600 hover:bg-cyan-700 text-white text-xs font-semibold transition disabled:opacity-50"
                    >
                      Mark as Shipped
                    </button>
                  )}

                  {order.fulfillment_status === 'shipped' && (
                    <button
                      onClick={() => handleFulfillmentTransition('delivered')}
                      disabled={isTransitioning}
                      className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold transition disabled:opacity-50"
                    >
                      Confirm Delivery
                    </button>
                  )}

                  {order.fulfillment_status === 'delivered' && (
                    <span className="inline-flex items-center gap-1.5 text-xs text-emerald-600 dark:text-emerald-400 font-medium">
                      <Truck className="w-4 h-4" />
                      Parcel delivered to customer
                    </span>
                  )}
                </>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Main Grid: Items & Details */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Order Items Table (2 cols) */}
        <div className="lg:col-span-2 space-y-6">
          <div className="bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl shadow-sm overflow-hidden">
            <div className="p-4 border-b border-neutral-200 dark:border-neutral-800 flex items-center justify-between">
              <h3 className="font-semibold text-neutral-900 dark:text-neutral-100 flex items-center gap-2 text-sm">
                <ShoppingBag className="w-4 h-4 text-primary-500" />
                Ordered Items ({order.items?.length || 0})
              </h3>
            </div>

            <div className="divide-y divide-neutral-200 dark:divide-neutral-800">
              {order.items?.map((item) => (
                <div key={item.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4">
                  <div className="flex items-start sm:items-center gap-3 min-w-0 flex-1">
                    <div className="w-10 h-10 rounded-lg bg-neutral-100 dark:bg-neutral-800 flex items-center justify-center text-neutral-500 shrink-0">
                      <Package className="w-5 h-5" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <h4 className="text-sm font-medium text-neutral-900 dark:text-neutral-100 break-words">
                        {item.product_name}
                      </h4>
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-neutral-400 mt-0.5">
                        <span className="font-mono break-all">SKU: {item.sku}</span>
                        {item.variant_attributes && item.variant_attributes.length > 0 && (
                          <>
                            <span>•</span>
                            <span className="break-words">{JSON.stringify(item.variant_attributes)}</span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="text-left sm:text-right shrink-0 pl-13 sm:pl-0">
                    <div className="text-sm font-semibold text-neutral-900 dark:text-neutral-100">
                      {formatCurrency(item.line_total, order.currency)}
                    </div>
                    <div className="text-xs text-neutral-400">
                      {item.quantity} × {formatCurrency(item.unit_price, order.currency)}
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* Financial Breakdown */}
            <div className="p-4 sm:p-5 bg-neutral-50/50 dark:bg-neutral-800/20 border-t border-neutral-200 dark:border-neutral-800 space-y-2 text-sm">
              <div className="flex justify-between gap-2 text-neutral-600 dark:text-neutral-400">
                <span>Subtotal</span>
                <span className="font-medium">
                  {formatCurrency(order.subtotal, order.currency)}
                </span>
              </div>
              <div className="flex justify-between gap-2 text-neutral-600 dark:text-neutral-400">
                <span>Shipping Fee</span>
                <span className="font-medium">
                  {formatCurrency(order.shipping_fee, order.currency)}
                </span>
              </div>
              {parseFloat(order.discount_amount || '0') > 0 && (
                <div className="flex justify-between gap-2 text-emerald-600 dark:text-emerald-400">
                  <span>Discount</span>
                  <span className="font-medium">
                    -{formatCurrency(order.discount_amount, order.currency)}
                  </span>
                </div>
              )}
              {parseFloat(order.tax_amount || '0') > 0 && (
                <div className="flex justify-between gap-2 text-neutral-600 dark:text-neutral-400">
                  <span>Tax</span>
                  <span className="font-medium">
                    {formatCurrency(order.tax_amount, order.currency)}
                  </span>
                </div>
              )}
              <div className="pt-2 border-t border-neutral-200 dark:border-neutral-800 flex justify-between gap-2 font-bold text-base text-neutral-900 dark:text-neutral-100">
                <span>Total Amount</span>
                <span>
                  {formatCurrency(order.total, order.currency)}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Sidebar Info Cards (1 col) */}
        <div className="space-y-6">
          {/* Shipping Address */}
          <div className="bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl p-5 shadow-sm">
            <h3 className="font-semibold text-neutral-900 dark:text-neutral-100 flex items-center gap-2 text-sm mb-3">
              <MapPin className="w-4 h-4 text-primary-500" />
              Delivery Destination
            </h3>
            {order.shipping_address ? (
              <div className="text-sm text-neutral-600 dark:text-neutral-300 space-y-1">
                <p className="font-semibold text-neutral-900 dark:text-neutral-100">
                  {order.shipping_address.full_name}
                </p>
                <p>{order.shipping_address.line1}</p>
                {order.shipping_address.line2 && <p>{order.shipping_address.line2}</p>}
                <p>
                  {order.shipping_address.city}
                  {order.shipping_address.state ? `, ${order.shipping_address.state}` : ''}{' '}
                  {order.shipping_address.postal_code}
                </p>
                <p className="font-medium text-neutral-800 dark:text-neutral-200">
                  {order.shipping_address.country}
                </p>
                {order.shipping_address.phone && (
                  <p className="text-xs text-neutral-500 pt-1 font-mono">
                    Tel: {order.shipping_address.phone}
                  </p>
                )}
              </div>
            ) : (
              <p className="text-xs text-neutral-400 italic">No delivery address provided.</p>
            )}
          </div>

          {/* Payment Status Card */}
          <div className="bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl p-5 shadow-sm">
            <h3 className="font-semibold text-neutral-900 dark:text-neutral-100 flex items-center gap-2 text-sm mb-3">
              <CreditCard className="w-4 h-4 text-primary-500" />
              Payment Information
            </h3>
            <div className="space-y-2 text-sm">
              <div className="flex justify-between items-center">
                <span className="text-neutral-500 dark:text-neutral-400">Payment Status</span>
                <span
                  className={`px-2 py-0.5 rounded text-xs font-semibold uppercase ${
                    order.payment_status === 'paid'
                      ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-400'
                      : 'bg-amber-50 text-amber-700 dark:bg-amber-950/50 dark:text-amber-400'
                  }`}
                >
                  {order.payment_status}
                </span>
              </div>
              <div className="flex justify-between items-center text-xs text-neutral-500 dark:text-neutral-400 pt-2 border-t border-neutral-200 dark:border-neutral-800">
                <span>Currency</span>
                <span className="font-mono">ETB</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Cancel Order Modal */}
      {cancelModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-2xl w-full max-w-md max-h-[90vh] overflow-y-auto shadow-xl p-4 sm:p-6 space-y-4">
            <h3 className="text-lg font-bold text-neutral-900 dark:text-neutral-100">
              Cancel Order
            </h3>
            <p className="text-sm text-neutral-500 dark:text-neutral-400 break-words">
              Are you sure you want to cancel order <span className="font-mono font-bold break-all">{order.order_number}</span>? Please provide a reason for records and customer notification.
            </p>
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-neutral-700 dark:text-neutral-300 mb-1.5">
                Cancellation Reason
              </label>
              <textarea
                rows={3}
                value={cancelReason}
                onChange={(e) => setCancelReason(e.target.value)}
                placeholder="e.g. Out of stock item, customer requested cancellation, or incorrect address..."
                className="w-full px-3.5 py-2 text-sm rounded-lg border border-neutral-300 dark:border-neutral-700 bg-transparent text-neutral-900 dark:text-neutral-100 focus:outline-none focus:ring-2 focus:ring-red-500"
              />
            </div>
            <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setCancelModalOpen(false)}
                className="px-4 py-2 rounded-lg border border-neutral-300 dark:border-neutral-700 text-neutral-700 dark:text-neutral-300 text-sm font-medium hover:bg-neutral-100 dark:hover:bg-neutral-800 transition"
              >
                Go Back
              </button>
              <button
                type="button"
                onClick={handleConfirmCancel}
                disabled={isCancelling}
                className="px-4 py-2 rounded-lg bg-red-600 hover:bg-red-700 text-white text-sm font-medium transition disabled:opacity-50"
              >
                {isCancelling ? 'Cancelling...' : 'Confirm Cancellation'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
