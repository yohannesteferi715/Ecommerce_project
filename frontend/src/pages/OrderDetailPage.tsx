import React, { useState } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  MapPin,
  Package,
  AlertTriangle,
  Receipt,
  XCircle,
  Ban,
  CreditCard,
  CheckCircle2,
} from 'lucide-react';
import { useGetOrderByIdQuery, useCancelOrderMutation } from '@/services/ordersApi';
import { useInitializePaymentMutation } from '@/services/paymentsApi';
import { OrderStatusBadge, PaymentStatusBadge, FulfillmentStatusBadge } from '@/components/orders/OrderStatusBadge';
import { OrderTimeline } from '@/components/orders/OrderTimeline';
import { Card, CardBody, CardHeader } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Alert } from '@/components/ui/Alert';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';

export const OrderDetailPage: React.FC = () => {
  const { orderId } = useParams<{ orderId: string }>();
  const navigate = useNavigate();

  const { data: order, isLoading, isError, refetch } = useGetOrderByIdQuery(orderId || '', {
    skip: !orderId,
  });

  const [cancelOrder, { isLoading: isCancelling }] = useCancelOrderMutation();
  const [initializePayment, { isLoading: isInitiatingPayment }] = useInitializePaymentMutation();

  const [showCancelModal, setShowCancelModal] = useState(false);
  const [cancelReason, setCancelReason] = useState('');
  const [cancelError, setCancelError] = useState<string | null>(null);
  const [cancelSuccess, setCancelSuccess] = useState<string | null>(null);
  const [payError, setPayError] = useState<string | null>(null);

  const handlePayWithChapa = async () => {
    if (!order) return;
    setPayError(null);
    try {
      const res = await initializePayment({
        order_id: order.id,
        return_url: `${window.location.origin}/payment/return`,
      }).unwrap();
      if (res?.data?.checkout_url) {
        window.location.href = res.data.checkout_url;
      }
    } catch (err: unknown) {
      const errObj = err as { data?: { detail?: string }; error?: string };
      setPayError(errObj?.data?.detail || errObj?.error || 'Failed to initialize Chapa payment.');
    }
  };

  const isCancellable = order && (order.status === 'pending' || order.status === 'confirmed');

  const handleConfirmCancel = async () => {
    if (!orderId) return;
    setCancelError(null);

    try {
      await cancelOrder({
        orderId,
        reason: cancelReason.trim() || undefined,
      }).unwrap();

      setCancelSuccess('Your order has been cancelled successfully. Any reserved inventory was restored.');
      setShowCancelModal(false);
      refetch();
    } catch (err: unknown) {
      const errorObj = err as { data?: { detail?: string }; error?: string };
      setCancelError(errorObj.data?.detail || errorObj.error || 'Failed to cancel order. Please try again.');
    }
  };

  if (isLoading) {
    return (
      <div className="py-24 flex flex-col items-center justify-center space-y-4">
        <LoadingSpinner size="lg" />
        <p className="text-sm text-gray-500">Loading order details...</p>
      </div>
    );
  }

  if (isError || !order) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-12">
        <Alert type="error" title="Order Not Found">
          We couldn't retrieve the details for this order. It may not exist or belong to another account.
        </Alert>
        <div className="mt-6 flex justify-center">
          <Button variant="primary" onClick={() => navigate('/orders')}>
            Return to Order History
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      {/* Back Link */}
      <div>
        <Link
          to="/orders"
          className="inline-flex items-center gap-2 text-sm font-medium text-brand-600 hover:text-brand-700 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Order History</span>
        </Link>
      </div>

      {/* Alerts */}
      {cancelSuccess && (
        <Alert type="success" title="Order Cancelled">
          {cancelSuccess}
        </Alert>
      )}

      {cancelError && (
        <Alert type="error" title="Cancellation Error">
          {cancelError}
        </Alert>
      )}

      {/* Order Header Card */}
      <Card>
        <CardBody className="p-6">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-6 border-b border-gray-100">
            <div>
              <div className="flex items-center gap-3 flex-wrap">
                <h1 className="text-2xl font-bold text-gray-900 tracking-tight">
                  {order.order_number}
                </h1>
                <OrderStatusBadge status={order.status} size="md" />
              </div>
              <p className="text-xs text-gray-500 mt-1">
                Placed on{' '}
                {new Date(order.created_at).toLocaleDateString('en-US', {
                  year: 'numeric',
                  month: 'long',
                  day: 'numeric',
                  hour: '2-digit',
                  minute: '2-digit',
                })}
              </p>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <PaymentStatusBadge status={order.payment_status} />
              <FulfillmentStatusBadge status={order.fulfillment_status} />

              {isCancellable && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setShowCancelModal(true)}
                  className="text-rose-600 border-rose-200 hover:bg-rose-50 ml-2"
                >
                  <Ban className="w-4 h-4 mr-1 text-rose-500" />
                  Cancel Order
                </Button>
              )}
            </div>
          </div>

          {/* Timeline */}
          <div className="pt-4">
            <OrderTimeline
              status={order.status}
              fulfillmentStatus={order.fulfillment_status}
              createdAt={order.created_at}
            />
          </div>

          {/* Cancelled Banner if cancelled */}
          {order.status === 'cancelled' && (
            <div className="mt-4 p-4 bg-rose-50 border border-rose-200 rounded-lg text-sm text-rose-800">
              <p className="font-semibold">Cancellation Details</p>
              {order.cancelled_at && (
                <p className="text-xs text-rose-600 mt-0.5">
                  Cancelled on {new Date(order.cancelled_at).toLocaleDateString('en-US', {
                    year: 'numeric',
                    month: 'short',
                    day: 'numeric',
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </p>
              )}
              {order.cancellation_reason && (
                <p className="text-xs text-rose-700 mt-1">
                  Reason: &ldquo;{order.cancellation_reason}&rdquo;
                </p>
              )}
            </div>
          )}
        </CardBody>
      </Card>

      {/* Details Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Items List (2 cols) */}
        <div className="lg:col-span-2 space-y-6">
          <Card>
            <CardHeader>
              <div className="flex items-center gap-2">
                <Package className="w-5 h-5 text-gray-500" />
                <h2 className="font-bold text-gray-900 text-lg">
                  Order Items ({order.items.length})
                </h2>
              </div>
            </CardHeader>
            <CardBody className="divide-y divide-gray-100">
              {order.items.map((item) => (
                <div key={item.id} className="py-4 first:pt-0 last:pb-0 flex items-start justify-between gap-4">
                  <div className="space-y-1">
                    <h3 className="font-semibold text-gray-900 text-sm">
                      {item.product_name}
                    </h3>
                    <p className="text-xs text-gray-400">SKU: {item.sku}</p>
                    {item.variant_attributes && item.variant_attributes.length > 0 && (
                      <div className="flex items-center gap-2 flex-wrap pt-0.5">
                        {item.variant_attributes.map((attr, idx) => (
                          <span
                            key={idx}
                            className="inline-block text-xs bg-gray-100 text-gray-600 px-2 py-0.5 rounded"
                          >
                            {typeof attr === 'object' && attr !== null
                              ? Object.entries(attr)
                                  .map(([k, v]) => `${k}: ${v}`)
                                  .join(', ')
                              : String(attr)}
                          </span>
                        ))}
                      </div>
                    )}
                    <p className="text-xs text-gray-500 pt-1">
                      ${parseFloat(item.unit_price).toFixed(2)} &times; {item.quantity}
                    </p>
                  </div>

                  <div className="text-right">
                    <span className="font-bold text-gray-900 text-sm">
                      ${parseFloat(item.line_total).toFixed(2)}
                    </span>
                  </div>
                </div>
              ))}
            </CardBody>
          </Card>

          {/* Shipping Address */}
          <Card>
            <CardHeader>
              <div className="flex items-center gap-2">
                <MapPin className="w-5 h-5 text-gray-500" />
                <h2 className="font-bold text-gray-900 text-lg">Shipping Address</h2>
              </div>
            </CardHeader>
            <CardBody>
              <div className="text-sm text-gray-700 space-y-1">
                <p className="font-semibold text-gray-900">
                  {order.shipping_address.full_name}
                </p>
                <p>{order.shipping_address.line1}</p>
                {order.shipping_address.line2 && <p>{order.shipping_address.line2}</p>}
                <p>
                  {order.shipping_address.city}
                  {order.shipping_address.state ? `, ${order.shipping_address.state}` : ''}{' '}
                  {order.shipping_address.postal_code}
                </p>
                <p>{order.shipping_address.country}</p>
                {order.shipping_address.phone && (
                  <p className="text-xs text-gray-500 pt-1">
                    Phone: {order.shipping_address.phone}
                  </p>
                )}
              </div>
            </CardBody>
          </Card>
        </div>

        {/* Financial Summary (1 col) */}
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <div className="flex items-center gap-2">
                <Receipt className="w-5 h-5 text-gray-500" />
                <h2 className="font-bold text-gray-900 text-lg">Payment Summary</h2>
              </div>
            </CardHeader>
            <CardBody className="space-y-3">
              <div className="flex justify-between text-sm text-gray-600">
                <span>Subtotal</span>
                <span className="font-medium text-gray-900">
                  ${parseFloat(order.subtotal).toFixed(2)}
                </span>
              </div>

              <div className="flex justify-between text-sm text-gray-600">
                <span>Shipping Fee</span>
                <span className="font-medium text-gray-900">
                  {parseFloat(order.shipping_fee) === 0
                    ? 'Free'
                    : `$${parseFloat(order.shipping_fee).toFixed(2)}`}
                </span>
              </div>

              {parseFloat(order.discount_amount) > 0 && (
                <div className="flex justify-between text-sm text-green-600">
                  <span>Discount</span>
                  <span>-${parseFloat(order.discount_amount).toFixed(2)}</span>
                </div>
              )}

              {parseFloat(order.tax_amount) > 0 && (
                <div className="flex justify-between text-sm text-gray-600">
                  <span>Tax</span>
                  <span className="font-medium text-gray-900">
                    ${parseFloat(order.tax_amount).toFixed(2)}
                  </span>
                </div>
              )}

              <div className="border-t border-gray-100 pt-3 flex justify-between items-baseline">
                <span className="font-bold text-gray-900 text-base">Total</span>
                <span className="font-bold text-gray-900 text-xl">
                  ${parseFloat(order.total).toFixed(2)}{' '}
                  <span className="text-xs font-normal text-gray-500">
                    {order.currency}
                  </span>
                </span>
              </div>

              {/* Chapa Payment Action */}
              {order.payment_status !== 'paid' && order.status !== 'cancelled' && (
                <div className="pt-4 border-t border-gray-100 space-y-3">
                  {payError && (
                    <p className="text-xs text-red-600 bg-red-50 p-2 rounded border border-red-200">
                      {payError}
                    </p>
                  )}
                  <Button
                    variant="primary"
                    size="lg"
                    className="w-full flex items-center justify-center gap-2 shadow-sm"
                    disabled={isInitiatingPayment}
                    isLoading={isInitiatingPayment}
                    onClick={handlePayWithChapa}
                  >
                    <CreditCard className="w-4 h-4" />
                    <span>Pay with Chapa (Telebirr / Cards)</span>
                  </Button>
                  <p className="text-[11px] text-gray-500 text-center">
                    Pay securely using Telebirr, CBE Birr, Awash Birr, or Bank Card.
                  </p>
                </div>
              )}

              {order.payment_status === 'paid' && (
                <div className="pt-3 border-t border-gray-100 flex items-center gap-2 text-emerald-700 bg-emerald-50/60 p-3 rounded-lg text-xs font-medium">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>Verified & Paid via Chapa Gateway</span>
                </div>
              )}
            </CardBody>
          </Card>
        </div>
      </div>

      {/* Cancel Confirmation Modal */}
      {showCancelModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="cancel-modal-title"
          className="fixed inset-0 z-50 overflow-y-auto bg-black/50 flex items-center justify-center p-4"
        >
          <div className="bg-white rounded-xl shadow-xl max-w-md w-full p-6 space-y-4 animate-scaleUp">
            <div className="flex items-center gap-3 text-rose-600">
              <div className="w-10 h-10 rounded-full bg-rose-50 flex items-center justify-center">
                <AlertTriangle className="w-6 h-6" />
              </div>
              <h3 id="cancel-modal-title" className="text-lg font-bold text-gray-900">
                Cancel Order {order.order_number}?
              </h3>
            </div>

            <p className="text-sm text-gray-600">
              Are you sure you want to cancel this order? This action cannot be undone. Reserved stock will be immediately returned to inventory.
            </p>

            <div className="space-y-1.5">
              <label htmlFor="cancel-reason" className="block text-xs font-medium text-gray-700">
                Reason for cancellation (Optional)
              </label>
              <textarea
                id="cancel-reason"
                rows={3}
                value={cancelReason}
                onChange={(e) => setCancelReason(e.target.value)}
                placeholder="E.g., Changed mind, ordered by mistake, found different item..."
                className="w-full text-sm rounded-lg border border-gray-300 p-2.5 focus:ring-2 focus:ring-brand-500 focus:outline-none"
              />
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setShowCancelModal(false)}
                disabled={isCancelling}
              >
                Keep Order
              </Button>
              <Button
                variant="danger"
                size="sm"
                onClick={handleConfirmCancel}
                isLoading={isCancelling}
                className="bg-rose-600 hover:bg-rose-700 text-white"
              >
                <XCircle className="w-4 h-4 mr-1" />
                Confirm Cancellation
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
