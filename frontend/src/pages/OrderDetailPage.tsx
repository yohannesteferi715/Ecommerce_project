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
  Download,
  RotateCcw,
  Archive,
  ArchiveRestore,
  HelpCircle,
  ShieldCheck,
  FileText,
  Copy,
  Check,
  AlertCircle,
  ShoppingCart,
} from 'lucide-react';
import {
  useGetOrderByIdQuery,
  useCancelOrderMutation,
  useArchiveOrderMutation,
  useRestoreOrderMutation,
  useReorderMutation,
  useRequestReturnMutation,
} from '@/services/ordersApi';
import { useInitializePaymentMutation } from '@/services/paymentsApi';
import {
  OrderStatusBadge,
  PaymentStatusBadge,
  FulfillmentStatusBadge,
} from '@/components/orders/OrderStatusBadge';
import { OrderTimeline } from '@/components/orders/OrderTimeline';
import { Card, CardBody, CardHeader } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Alert } from '@/components/ui/Alert';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import { ReorderResult } from '@/types/orders';
import { formatCurrency } from '@/utils/currency';

export const OrderDetailPage: React.FC = () => {
  const { orderId } = useParams<{ orderId: string }>();
  const navigate = useNavigate();

  const {
    data: order,
    isLoading,
    isError,
    refetch,
  } = useGetOrderByIdQuery(orderId || '', {
    skip: !orderId,
  });

  const [cancelOrder, { isLoading: isCancelling }] = useCancelOrderMutation();
  const [archiveOrder, { isLoading: isArchiving }] = useArchiveOrderMutation();
  const [restoreOrder, { isLoading: isRestoring }] = useRestoreOrderMutation();
  const [reorder, { isLoading: isReordering }] = useReorderMutation();
  const [requestReturn, { isLoading: isSubmittingReturn }] = useRequestReturnMutation();
  const [initializePayment, { isLoading: isInitiatingPayment }] = useInitializePaymentMutation();

  // Modals state
  const [showCancelModal, setShowCancelModal] = useState(false);
  const [cancelReason, setCancelReason] = useState('');

  const [showArchiveModal, setShowArchiveModal] = useState(false);
  const [showReturnModal, setShowReturnModal] = useState(false);
  const [returnReason, setReturnReason] = useState<
    'defective' | 'wrong_item' | 'not_as_described' | 'changed_mind' | 'other'
  >('defective');
  const [returnDetails, setReturnDetails] = useState('');

  const [reorderResult, setReorderResult] = useState<ReorderResult | null>(null);

  // Notifications state
  const [toastMessage, setToastMessage] = useState<{
    text: string;
    type: 'success' | 'error';
  } | null>(null);
  const [payError, setPayError] = useState<string | null>(null);
  const [copiedOrderId, setCopiedOrderId] = useState<string | null>(null);
  const [isDownloadingInvoice, setIsDownloadingInvoice] = useState(false);

  const showToast = (text: string, type: 'success' | 'error' = 'success') => {
    setToastMessage({ text, type });
    setTimeout(() => setToastMessage(null), 5000);
  };

  const handleCopyOrderNumber = () => {
    if (!order) return;
    navigator.clipboard.writeText(order.order_number);
    setCopiedOrderId(order.order_number);
    setTimeout(() => setCopiedOrderId(null), 2000);
  };

  // Payment Handler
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

  // Cancel Handler
  const handleConfirmCancel = async () => {
    if (!orderId) return;
    try {
      await cancelOrder({
        orderId,
        reason: cancelReason.trim() || undefined,
      }).unwrap();

      showToast('Your order was cancelled successfully. Any reserved stock was returned to inventory.');
      setShowCancelModal(false);
      setCancelReason('');
      refetch();
    } catch (err: unknown) {
      const errorObj = err as { data?: { detail?: string }; error?: string };
      showToast(errorObj?.data?.detail || errorObj?.error || 'Failed to cancel order.', 'error');
    }
  };

  // Archive / Restore Handler
  const handleToggleArchive = async () => {
    if (!order) return;
    try {
      if (order.is_archived) {
        await restoreOrder(order.id).unwrap();
        showToast(`Order ${order.order_number} restored to active orders.`);
      } else {
        await archiveOrder(order.id).unwrap();
        showToast(`Order ${order.order_number} moved to archived orders.`);
      }
      setShowArchiveModal(false);
      refetch();
    } catch (err: unknown) {
      const errorObj = err as { data?: { detail?: string }; error?: string };
      showToast(errorObj?.data?.detail || 'Failed to update order archive status.', 'error');
    }
  };

  // Reorder Handler
  const handleReorder = async () => {
    if (!order) return;
    try {
      const res = await reorder(order.id).unwrap();
      setReorderResult(res);
      showToast(res.message, res.added_items.length > 0 ? 'success' : 'error');
    } catch (err: unknown) {
      const errorObj = err as { data?: { detail?: string }; error?: string };
      showToast(errorObj?.data?.detail || 'Failed to reorder items.', 'error');
    }
  };

  // Return Handler
  const handleConfirmReturn = async () => {
    if (!order) return;
    try {
      await requestReturn({
        orderId: order.id,
        reason: returnReason,
        details: returnDetails.trim() || undefined,
      }).unwrap();

      showToast(`Return request submitted for order ${order.order_number}.`);
      setShowReturnModal(false);
      setReturnDetails('');
      setReturnReason('defective');
      refetch();
    } catch (err: unknown) {
      const errorObj = err as { data?: { detail?: string }; error?: string };
      showToast(errorObj?.data?.detail || 'Failed to submit return request.', 'error');
    }
  };

  // Download Invoice Handler
  const handleDownloadInvoice = () => {
    if (!order) return;
    setIsDownloadingInvoice(true);
    const token = localStorage.getItem('access_token');
    const invoiceUrl = `/api/orders/${order.id}/invoice/`;

    fetch(invoiceUrl, {
      headers: {
        Authorization: token ? `Bearer ${token}` : '',
      },
    })
      .then((res) => {
        if (!res.ok) throw new Error('Failed to download invoice');
        return res.blob();
      })
      .then((blob) => {
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `invoice_${order.order_number}.pdf`;
        document.body.appendChild(a);
        a.click();
        window.URL.revokeObjectURL(url);
        document.body.removeChild(a);
        showToast(`Invoice for ${order.order_number} downloaded.`);
      })
      .catch(() => {
        showToast('Failed to download invoice PDF. Please try again.', 'error');
      })
      .finally(() => {
        setIsDownloadingInvoice(false);
      });
  };

  if (isLoading) {
    return (
      <div className="py-24 flex flex-col items-center justify-center space-y-4">
        <LoadingSpinner size="lg" />
        <p className="text-sm text-gray-500 font-medium">Loading order details...</p>
      </div>
    );
  }

  if (isError || !order) {
    return (
      <div className="max-w-3xl mx-auto py-12">
        <Alert type="error" title="Order Not Found">
          We couldn't retrieve the details for this order. It may not exist or belongs to another account.
        </Alert>
        <div className="mt-6 flex justify-center">
          <Button variant="primary" onClick={() => navigate('/orders')}>
            Return to Order History
          </Button>
        </div>
      </div>
    );
  }

  const isCancellable = order.is_cancellable;
  const isReturnEligible = order.is_return_eligible;
  const hasReturns = order.return_requests && order.return_requests.length > 0;

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      {/* Toast Notification */}
      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed bottom-20 sm:bottom-6 left-4 right-4 sm:left-auto sm:right-6 z-50 px-4 py-3 rounded-lg shadow-lg text-sm font-medium flex items-center gap-2 max-w-md animate-slideUp ${
            toastMessage.type === 'success'
              ? 'bg-emerald-600 text-white'
              : 'bg-rose-600 text-white'
          }`}
        >
          {toastMessage.type === 'success' ? (
            <CheckCircle2 className="w-5 h-5 flex-shrink-0" />
          ) : (
            <AlertCircle className="w-5 h-5 flex-shrink-0" />
          )}
          <span>{toastMessage.text}</span>
        </div>
      )}

      {/* Top Navigation */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link
          to="/orders"
          className="inline-flex items-center gap-2 text-sm font-medium text-brand-600 hover:text-brand-700 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Order History</span>
        </Link>

        {order.is_archived && (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium bg-amber-100 text-amber-800">
            <Archive className="w-3.5 h-3.5" />
            Archived Order
          </span>
        )}
      </div>

      {/* Order Header Card */}
      <Card>
        <CardBody className="p-4 sm:p-6">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-6 border-b border-gray-100 dark:border-slate-800">
            <div className="min-w-0">
              <div className="flex items-center gap-3 flex-wrap">
                <div className="flex items-center gap-1.5 min-w-0">
                  <h1 className="text-xl sm:text-2xl font-bold text-gray-900 dark:text-slate-100 tracking-tight break-all">
                    {order.order_number}
                  </h1>
                  <button
                    onClick={handleCopyOrderNumber}
                    title="Copy Order ID"
                    className="p-1 text-gray-400 dark:text-slate-500 hover:text-gray-600 dark:hover:text-slate-300 rounded transition-colors"
                  >
                    {copiedOrderId === order.order_number ? (
                      <Check className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                    ) : (
                      <Copy className="w-4 h-4" />
                    )}
                  </button>
                </div>
                <OrderStatusBadge status={order.status} size="md" />
              </div>

              <div className="flex items-center gap-3 mt-1.5 text-xs text-gray-500 dark:text-slate-400 flex-wrap">
                <span>
                  Placed on{' '}
                  {new Date(order.created_at).toLocaleDateString('en-US', {
                    year: 'numeric',
                    month: 'long',
                    day: 'numeric',
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </span>
                {order.invoice_number && (
                  <>
                    <span>•</span>
                    <span className="font-mono text-gray-600 dark:text-slate-300">
                      Invoice: {order.invoice_number}
                    </span>
                  </>
                )}
              </div>
            </div>

            {/* Badges & Quick Action Header */}
            <div className="flex items-center gap-2 flex-wrap">
              <PaymentStatusBadge status={order.payment_status} />
              <FulfillmentStatusBadge status={order.fulfillment_status} />

              {/* PDF Invoice Button */}
              <Button
                variant="outline"
                size="sm"
                onClick={handleDownloadInvoice}
                isLoading={isDownloadingInvoice}
                disabled={isDownloadingInvoice}
                className="text-gray-700 dark:text-slate-200 hover:text-brand-600 dark:hover:text-brand-400"
                title="Download official PDF invoice"
              >
                <Download className="w-3.5 h-3.5 mr-1" />
                Invoice (PDF)
              </Button>

              {/* Archive / Restore Button */}
              <Button
                variant="outline"
                size="sm"
                onClick={() => setShowArchiveModal(true)}
                className="text-gray-600 dark:text-slate-300 hover:text-gray-900 dark:hover:text-slate-100"
                title={order.is_archived ? 'Restore order' : 'Archive order'}
              >
                {order.is_archived ? (
                  <>
                    <ArchiveRestore className="w-3.5 h-3.5 mr-1 text-brand-600 dark:text-brand-400" />
                    Restore
                  </>
                ) : (
                  <>
                    <Archive className="w-3.5 h-3.5 mr-1" />
                    Archive
                  </>
                )}
              </Button>

              {/* Cancel Button if eligible */}
              {isCancellable && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setShowCancelModal(true)}
                  className="text-rose-600 dark:text-rose-400 border-rose-200 dark:border-rose-800 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                >
                  <Ban className="w-3.5 h-3.5 mr-1 text-rose-500" />
                  Cancel Order
                </Button>
              )}
            </div>
          </div>

          {/* Tracking Timeline */}
          <div className="pt-6">
            <h3 className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2">
              Fulfillment & Tracking Timeline
            </h3>
            <OrderTimeline
              status={order.status}
              fulfillmentStatus={order.fulfillment_status}
              createdAt={order.created_at}
            />
          </div>

          {/* Cancelled Alert Banner */}
          {order.status === 'cancelled' && (
            <div className="mt-6 p-4 bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 rounded-xl text-sm text-rose-900 dark:text-rose-200">
              <div className="flex items-start gap-3">
                <AlertTriangle className="w-5 h-5 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <p className="font-semibold text-rose-800 dark:text-rose-200">This order has been cancelled</p>
                  {order.cancelled_at && (
                    <p className="text-xs text-rose-600 dark:text-rose-300">
                      Cancelled on{' '}
                      {new Date(order.cancelled_at).toLocaleDateString('en-US', {
                        year: 'numeric',
                        month: 'short',
                        day: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </p>
                  )}
                  {order.cancellation_reason ? (
                    <p className="text-xs text-rose-700 dark:text-rose-300">
                      Reason: &ldquo;{order.cancellation_reason}&rdquo;
                    </p>
                  ) : (
                    <p className="text-xs text-rose-700 dark:text-rose-300">No specific cancellation reason provided.</p>
                  )}
                  <p className="text-xs text-rose-600 dark:text-rose-400 pt-1">
                    All items have been restored to catalog inventory. If you were charged, a refund is processed in accordance with our refund policy.
                  </p>
                </div>
              </div>
            </div>
          )}
        </CardBody>
      </Card>

      {/* Return Requests Section (if any return requests exist) */}
      {hasReturns && (
        <Card className="border-indigo-100 dark:border-indigo-900/60 bg-indigo-50/20 dark:bg-indigo-950/20">
          <CardHeader>
            <div className="flex items-center gap-2">
              <RotateCcw className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
              <h2 className="font-bold text-gray-900 dark:text-slate-100 text-lg">
                Return & Refund Requests ({order.return_requests?.length})
              </h2>
            </div>
          </CardHeader>
          <CardBody className="divide-y divide-indigo-100 dark:divide-indigo-900/40">
            {order.return_requests?.map((req) => (
              <div key={req.id} className="py-4 first:pt-0 last:pb-0 space-y-2">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-sm text-gray-900 dark:text-slate-100">
                      Reason: {req.reason_display}
                    </span>
                    <span
                      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                        req.status === 'REFUNDED'
                          ? 'bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300'
                          : req.status === 'APPROVED'
                          ? 'bg-blue-100 dark:bg-blue-950 text-blue-800 dark:text-blue-300'
                          : req.status === 'REJECTED'
                          ? 'bg-rose-100 dark:bg-rose-950 text-rose-800 dark:text-rose-300'
                          : 'bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-300'
                      }`}
                    >
                      {req.status_display}
                    </span>
                  </div>
                  <span className="text-xs text-gray-500 dark:text-slate-400">
                    Requested on{' '}
                    {new Date(req.created_at).toLocaleDateString('en-US', {
                      year: 'numeric',
                      month: 'short',
                      day: 'numeric',
                    })}
                  </span>
                </div>

                {req.details && (
                  <p className="text-xs text-gray-700 dark:text-slate-300 bg-white dark:bg-slate-800 p-2.5 rounded-lg border border-indigo-100 dark:border-indigo-900/50">
                    <span className="font-medium text-gray-900 dark:text-slate-100">Customer Note:</span> {req.details}
                  </p>
                )}

                {req.refund_amount && (
                  <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                    Approved Refund: {formatCurrency(req.refund_amount, order.currency)}
                  </p>
                )}

                {req.admin_notes && (
                  <div className="text-xs text-gray-600 dark:text-slate-300 bg-white dark:bg-slate-800 p-2 rounded border border-gray-200 dark:border-slate-700">
                    <span className="font-semibold text-gray-800 dark:text-slate-100">Support Staff Note:</span>{' '}
                    {req.admin_notes}
                  </div>
                )}
              </div>
            ))}
          </CardBody>
        </Card>
      )}

      {/* Main Grid: Items & Shipping (2 cols) + Payment & Actions (1 col) */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Column (2 cols) */}
        <div className="lg:col-span-2 space-y-6">
          {/* Purchased Items Card */}
          <Card>
            <CardHeader className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Package className="w-5 h-5 text-gray-500 dark:text-slate-400" />
                <h2 className="font-bold text-gray-900 dark:text-slate-100 text-lg">
                  Purchased Items ({order.items.length})
                </h2>
              </div>
              <span className="text-xs text-gray-400 dark:text-slate-500">Snapshot from purchase time</span>
            </CardHeader>
            <CardBody className="divide-y divide-gray-100 dark:divide-slate-800">
              {order.items.map((item) => (
                <div
                  key={item.id}
                  className="py-4 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-start justify-between gap-3 sm:gap-4"
                >
                  <div className="flex items-start gap-3 sm:gap-4 min-w-0 flex-1">
                    {/* Thumbnail Image */}
                    <div className="w-16 h-16 rounded-lg bg-gray-100 dark:bg-slate-800 border border-gray-200 dark:border-slate-700 overflow-hidden flex-shrink-0 flex items-center justify-center">
                      {item.image_url ? (
                        <img
                          src={item.image_url}
                          alt={item.product_name}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <Package className="w-6 h-6 text-gray-400 dark:text-slate-500" />
                      )}
                    </div>

                    {/* Details */}
                    <div className="space-y-1 min-w-0 flex-1">
                      <h3 className="font-semibold text-gray-900 dark:text-slate-100 text-sm break-words">
                        {item.product_name}
                      </h3>
                      <p className="text-xs font-mono text-gray-400 dark:text-slate-500 break-all">SKU: {item.sku}</p>

                      {/* Variant Attributes */}
                      {item.variant_attributes && item.variant_attributes.length > 0 && (
                        <div className="flex items-center gap-1.5 flex-wrap pt-0.5">
                          {item.variant_attributes.map((attr, idx) => (
                            <span
                              key={idx}
                              className="inline-block text-[11px] bg-gray-100 dark:bg-slate-800 text-gray-600 dark:text-slate-300 px-2 py-0.5 rounded border border-gray-200 dark:border-slate-700"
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

                      <p className="text-xs text-gray-500 dark:text-slate-400 pt-1">
                        {formatCurrency(item.unit_price, order.currency)} &times; {item.quantity}{' '}
                        {item.quantity === 1 ? 'unit' : 'units'}
                      </p>
                    </div>
                  </div>

                  {/* Line Total */}
                  <div className="text-right self-end sm:self-auto shrink-0">
                    <span className="font-bold text-gray-900 dark:text-slate-100 text-sm whitespace-nowrap">
                      {formatCurrency(item.line_total, order.currency)}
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
                <MapPin className="w-5 h-5 text-gray-500 dark:text-slate-400" />
                <h2 className="font-bold text-gray-900 dark:text-slate-100 text-lg">Shipping Address</h2>
              </div>
            </CardHeader>
            <CardBody>
              <div className="text-sm text-gray-700 dark:text-slate-300 space-y-1">
                <p className="font-semibold text-gray-900 dark:text-slate-100 text-base">
                  {order.shipping_address.full_name}
                </p>
                <p>{order.shipping_address.line1}</p>
                {order.shipping_address.line2 && <p>{order.shipping_address.line2}</p>}
                <p>
                  {order.shipping_address.city}
                  {order.shipping_address.state ? `, ${order.shipping_address.state}` : ''}{' '}
                  {order.shipping_address.postal_code}
                </p>
                <p className="font-medium text-gray-800 dark:text-slate-200">{order.shipping_address.country}</p>
                {order.shipping_address.phone && (
                  <p className="text-xs text-gray-500 dark:text-slate-400 pt-1">
                    Contact Phone: {order.shipping_address.phone}
                  </p>
                )}
              </div>
            </CardBody>
          </Card>

          {/* Support / Help Notice */}
          <div className="p-4 bg-gray-50 dark:bg-slate-900/80 border border-gray-200 dark:border-slate-800 rounded-xl flex items-start gap-3">
            <HelpCircle className="w-5 h-5 text-gray-500 dark:text-slate-400 shrink-0 mt-0.5" />
            <div className="text-xs text-gray-600 dark:text-slate-300 space-y-1">
              <p className="font-semibold text-gray-800 dark:text-slate-100">Need help with this order?</p>
              <p>
                If you have questions regarding shipping, delivery delays, or need to amend delivery instructions, our support team is available 24/7.
              </p>
              <div className="pt-1">
                <a
                  href="mailto:support@ecommerce.com"
                  className="font-medium text-brand-600 dark:text-brand-400 hover:underline inline-flex items-center gap-1"
                >
                  Contact Customer Support &rarr;
                </a>
              </div>
            </div>
          </div>
        </div>

        {/* Right Column (1 col): Payment & Actions */}
        <div className="space-y-6">
          {/* Financial Breakdown */}
          <Card>
            <CardHeader>
              <div className="flex items-center gap-2">
                <Receipt className="w-5 h-5 text-gray-500 dark:text-slate-400" />
                <h2 className="font-bold text-gray-900 dark:text-slate-100 text-lg">Order Summary</h2>
              </div>
            </CardHeader>
            <CardBody className="space-y-3">
              <div className="flex justify-between gap-2 text-sm text-gray-600 dark:text-slate-400">
                <span>Subtotal</span>
                <span className="font-medium text-gray-900 dark:text-slate-100 whitespace-nowrap">
                  {formatCurrency(order.subtotal, order.currency)}
                </span>
              </div>

              <div className="flex justify-between gap-2 text-sm text-gray-600 dark:text-slate-400">
                <span>Shipping Fee</span>
                <span className="font-medium text-gray-900 dark:text-slate-100 whitespace-nowrap">
                  {parseFloat(order.shipping_fee) === 0
                    ? 'Free'
                    : formatCurrency(order.shipping_fee, order.currency)}
                </span>
              </div>

              {parseFloat(order.discount_amount) > 0 && (
                <div className="flex justify-between gap-2 text-sm text-emerald-600 dark:text-emerald-400">
                  <span>Discounts Applied</span>
                  <span className="whitespace-nowrap">
                    {formatCurrency(-Math.abs(parseFloat(order.discount_amount)), order.currency)}
                  </span>
                </div>
              )}

              {parseFloat(order.tax_amount) > 0 && (
                <div className="flex justify-between gap-2 text-sm text-gray-600 dark:text-slate-400">
                  <span>Estimated Tax</span>
                  <span className="font-medium text-gray-900 dark:text-slate-100 whitespace-nowrap">
                    {formatCurrency(order.tax_amount, order.currency)}
                  </span>
                </div>
              )}

              <div className="border-t border-gray-100 dark:border-slate-800 pt-3 flex flex-wrap justify-between items-baseline gap-2">
                <span className="font-bold text-gray-900 dark:text-slate-100 text-base">Total</span>
                <span className="font-bold text-gray-900 dark:text-slate-100 text-xl sm:text-2xl whitespace-nowrap">
                  {formatCurrency(order.total, order.currency)}
                </span>
              </div>

              {/* Payment Status State */}
              {order.payment_status === 'paid' ? (
                <div className="pt-3 border-t border-gray-100 dark:border-slate-800 flex items-center gap-2 text-emerald-700 dark:text-emerald-300 bg-emerald-50/70 dark:bg-emerald-950/40 p-3 rounded-lg text-xs font-medium border border-emerald-200 dark:border-emerald-800/60">
                  <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  <span>Payment verified & received via Chapa Gateway</span>
                </div>
              ) : order.status !== 'cancelled' ? (
                <div className="pt-4 border-t border-gray-100 dark:border-slate-800 space-y-3">
                  {payError && (
                    <p className="text-xs text-red-600 dark:text-red-400 bg-red-50 dark:bg-rose-950/50 p-2.5 rounded border border-red-200 dark:border-rose-800">
                      {payError}
                    </p>
                  )}
                  <Button
                    variant="primary"
                    size="lg"
                    className="w-full flex items-center justify-center gap-2 shadow-sm font-semibold"
                    disabled={isInitiatingPayment}
                    isLoading={isInitiatingPayment}
                    onClick={handlePayWithChapa}
                  >
                    <CreditCard className="w-4 h-4" />
                    <span>Pay with Chapa (Telebirr / Cards)</span>
                  </Button>
                  <p className="text-[11px] text-gray-500 dark:text-slate-400 text-center">
                    Pay securely using Telebirr, CBE Birr, Awash Birr, or Bank Card.
                  </p>
                </div>
              ) : null}
            </CardBody>
          </Card>

          {/* Customer Actions Card */}
          <Card>
            <CardHeader>
              <h2 className="font-bold text-gray-900 dark:text-slate-100 text-base">Order Actions</h2>
            </CardHeader>
            <CardBody className="space-y-3">
              {/* Download Invoice Button */}
              <Button
                variant="outline"
                size="md"
                className="w-full justify-start text-gray-800 dark:text-slate-200 hover:text-brand-600 dark:hover:text-brand-400"
                onClick={handleDownloadInvoice}
                isLoading={isDownloadingInvoice}
                disabled={isDownloadingInvoice}
              >
                <FileText className="w-4 h-4 mr-2 text-brand-600 dark:text-brand-400" />
                <span>Download Official Invoice (PDF)</span>
              </Button>

              {/* Reorder Button */}
              <Button
                variant="outline"
                size="md"
                className="w-full justify-start text-gray-800 dark:text-slate-200 hover:text-brand-600 dark:hover:text-brand-400"
                onClick={handleReorder}
                isLoading={isReordering}
                disabled={isReordering}
              >
                <RotateCcw className="w-4 h-4 mr-2 text-brand-600 dark:text-brand-400" />
                <span>Reorder These Items</span>
              </Button>

              {/* Request Return (Delivered orders eligible for return) */}
              {isReturnEligible && (
                <Button
                  variant="outline"
                  size="md"
                  className="w-full justify-start text-indigo-700 dark:text-indigo-300 border-indigo-200 dark:border-indigo-800 hover:bg-indigo-50 dark:hover:bg-indigo-950/40"
                  onClick={() => setShowReturnModal(true)}
                >
                  <RotateCcw className="w-4 h-4 mr-2 text-indigo-600 dark:text-indigo-400" />
                  <span>Request Return / Refund</span>
                </Button>
              )}

              {/* Cancel Order (Pending / Confirmed orders) */}
              {isCancellable && (
                <Button
                  variant="outline"
                  size="md"
                  className="w-full justify-start text-rose-600 dark:text-rose-400 border-rose-200 dark:border-rose-800 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                  onClick={() => setShowCancelModal(true)}
                >
                  <Ban className="w-4 h-4 mr-2 text-rose-500" />
                  <span>Cancel This Order</span>
                </Button>
              )}

              {/* Archive / Restore Order */}
              <Button
                variant="ghost"
                size="sm"
                className="w-full justify-start text-gray-500 dark:text-slate-400 hover:text-gray-800 dark:hover:text-slate-200"
                onClick={() => setShowArchiveModal(true)}
              >
                {order.is_archived ? (
                  <>
                    <ArchiveRestore className="w-4 h-4 mr-2" />
                    <span>Restore to Active History</span>
                  </>
                ) : (
                  <>
                    <Archive className="w-4 h-4 mr-2" />
                    <span>Hide / Archive Order</span>
                  </>
                )}
              </Button>
            </CardBody>
          </Card>
        </div>
      </div>

      {/* Cancel Order Confirmation Modal */}
      {showCancelModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="cancel-modal-title"
          className="fixed inset-0 z-50 overflow-y-auto bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 animate-fadeIn"
        >
          <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-xl border border-gray-200 dark:border-slate-800 max-w-md w-full max-h-[90vh] overflow-y-auto p-4 sm:p-6 space-y-4 animate-scaleUp">
            <div className="flex items-center gap-3 text-rose-600 dark:text-rose-400">
              <div className="w-10 h-10 rounded-full bg-rose-50 dark:bg-rose-950/60 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-6 h-6" />
              </div>
              <h3 id="cancel-modal-title" className="text-lg font-bold text-gray-900 dark:text-slate-100">
                Cancel Order {order.order_number}?
              </h3>
            </div>

            <p className="text-sm text-gray-600 dark:text-slate-300">
              Are you sure you want to cancel this order? This action cannot be undone. Reserved stock will be immediately returned to catalog inventory.
            </p>

            <div className="space-y-1.5">
              <label htmlFor="cancel-reason" className="block text-xs font-medium text-gray-700 dark:text-slate-300">
                Reason for cancellation (Optional)
              </label>
              <textarea
                id="cancel-reason"
                rows={3}
                value={cancelReason}
                onChange={(e) => setCancelReason(e.target.value)}
                placeholder="E.g., Ordered wrong size, found better price, change of mind..."
                className="w-full text-sm rounded-lg border border-gray-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 p-2.5 focus:ring-2 focus:ring-brand-500 focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2 sm:gap-3 pt-2">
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

      {/* Archive / Restore Confirmation Modal */}
      {showArchiveModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="archive-modal-title"
          className="fixed inset-0 z-50 overflow-y-auto bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 animate-fadeIn"
        >
          <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-xl border border-gray-200 dark:border-slate-800 max-w-md w-full max-h-[90vh] overflow-y-auto p-4 sm:p-6 space-y-4 animate-scaleUp">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-gray-100 dark:bg-slate-800 flex items-center justify-center text-gray-700 dark:text-slate-300 shrink-0">
                {order.is_archived ? (
                  <ArchiveRestore className="w-5 h-5 text-brand-600 dark:text-brand-400" />
                ) : (
                  <Archive className="w-5 h-5" />
                )}
              </div>
              <h3 id="archive-modal-title" className="text-lg font-bold text-gray-900 dark:text-slate-100">
                {order.is_archived ? 'Restore Order' : 'Archive Order'}?
              </h3>
            </div>

            <p className="text-sm text-gray-600 dark:text-slate-300">
              {order.is_archived
                ? `Restore order ${order.order_number} to your active Order History list.`
                : `Order ${order.order_number} will be hidden from your default Order History list. You can view or restore it anytime from the Archived Orders tab.`}
            </p>

            <div className="flex flex-wrap items-center justify-end gap-2 sm:gap-3 pt-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setShowArchiveModal(false)}
                disabled={isArchiving || isRestoring}
              >
                Cancel
              </Button>
              <Button
                variant="primary"
                size="sm"
                onClick={handleToggleArchive}
                isLoading={isArchiving || isRestoring}
              >
                {order.is_archived ? 'Restore Order' : 'Archive Order'}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Return Request Modal */}
      {showReturnModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="return-modal-title"
          className="fixed inset-0 z-50 overflow-y-auto bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 animate-fadeIn"
        >
          <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-xl border border-gray-200 dark:border-slate-800 max-w-md w-full max-h-[90vh] overflow-y-auto p-4 sm:p-6 space-y-4 animate-scaleUp">
            <div className="flex items-center gap-3 text-indigo-600 dark:text-indigo-400">
              <div className="w-10 h-10 rounded-full bg-indigo-50 dark:bg-indigo-950/60 flex items-center justify-center shrink-0">
                <RotateCcw className="w-5 h-5" />
              </div>
              <h3 id="return-modal-title" className="text-lg font-bold text-gray-900 dark:text-slate-100">
                Request Return / Refund
              </h3>
            </div>

            <p className="text-sm text-gray-600 dark:text-slate-300">
              Submit a return request for delivered order{' '}
              <span className="font-semibold text-gray-900 dark:text-slate-100">{order.order_number}</span>. Our team will review your request within 1-2 business days.
            </p>

            <div className="space-y-1.5">
              <label htmlFor="return-reason" className="block text-xs font-medium text-gray-700 dark:text-slate-300">
                Reason for return *
              </label>
              <select
                id="return-reason"
                value={returnReason}
                onChange={(e) =>
                  setReturnReason(
                    e.target.value as 'defective' | 'wrong_item' | 'not_as_described' | 'changed_mind' | 'other'
                  )
                }
                className="w-full text-sm rounded-lg border border-gray-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 p-2.5 focus:ring-2 focus:ring-brand-500 focus:outline-none"
              >
                <option value="defective">Defective or Damaged Item</option>
                <option value="wrong_item">Received Wrong Product / Size</option>
                <option value="not_as_described">Item Does Not Match Description</option>
                <option value="changed_mind">No Longer Needed / Changed Mind</option>
                <option value="other">Other Reason</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="return-details" className="block text-xs font-medium text-gray-700 dark:text-slate-300">
                Additional Details (Optional)
              </label>
              <textarea
                id="return-details"
                rows={3}
                value={returnDetails}
                onChange={(e) => setReturnDetails(e.target.value)}
                placeholder="Describe the issue or provide details about condition..."
                className="w-full text-sm rounded-lg border border-gray-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 p-2.5 focus:ring-2 focus:ring-brand-500 focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2 sm:gap-3 pt-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setShowReturnModal(false)}
                disabled={isSubmittingReturn}
              >
                Cancel
              </Button>
              <Button
                variant="primary"
                size="sm"
                onClick={handleConfirmReturn}
                isLoading={isSubmittingReturn}
              >
                Submit Request
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Reorder Result Modal */}
      {reorderResult && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="reorder-modal-title"
          className="fixed inset-0 z-50 overflow-y-auto bg-black/50 flex items-center justify-center p-4 animate-fadeIn"
        >
          <div className="bg-white dark:bg-slate-900 rounded-xl shadow-xl border border-gray-200 dark:border-slate-800 max-w-md w-full max-h-[90vh] overflow-y-auto p-4 sm:p-6 space-y-4 animate-scaleUp">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                <ShoppingCart className="w-5 h-5" />
              </div>
              <h3 id="reorder-modal-title" className="text-lg font-bold text-gray-900 dark:text-slate-100">
                Items Added to Cart
              </h3>
            </div>

            <p className="text-sm text-gray-600 dark:text-slate-300">{reorderResult.message}</p>

            {reorderResult.added_items.length > 0 && (
              <div className="bg-gray-50 dark:bg-slate-800/70 rounded-lg p-3 space-y-2 border border-gray-200 dark:border-slate-700">
                <p className="text-xs font-semibold text-gray-700 dark:text-slate-300 uppercase tracking-wider">
                  Added to Cart ({reorderResult.added_items.length})
                </p>
                <div className="space-y-1 divide-y divide-gray-200/60 dark:divide-slate-700 max-h-40 overflow-y-auto pr-1">
                  {reorderResult.added_items.map((it, idx) => (
                    <div key={idx} className="pt-1.5 first:pt-0 flex justify-between gap-2 text-xs">
                      <span className="text-gray-800 dark:text-slate-200 font-medium truncate min-w-0 flex-1">
                        {it.product_name} &times; {it.quantity}
                      </span>
                      <span className="text-gray-600 dark:text-slate-300 font-semibold whitespace-nowrap shrink-0">
                        {formatCurrency(it.unit_price, order.currency)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {reorderResult.unavailable_items.length > 0 && (
              <div className="bg-amber-50 dark:bg-amber-950/40 rounded-lg p-3 space-y-1.5 border border-amber-200 dark:border-amber-800/70">
                <p className="text-xs font-semibold text-amber-800 dark:text-amber-300 uppercase tracking-wider">
                  Unavailable Items ({reorderResult.unavailable_items.length})
                </p>
                <div className="space-y-1 max-h-32 overflow-y-auto pr-1">
                  {reorderResult.unavailable_items.map((it, idx) => (
                    <div key={idx} className="text-xs text-amber-900 dark:text-amber-200 flex justify-between gap-2">
                      <span className="font-medium truncate min-w-0 flex-1">{it.product_name}</span>
                      <span className="text-[11px] text-amber-700 dark:text-amber-400 shrink-0">{it.reason}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-end gap-2 sm:gap-3 pt-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setReorderResult(null)}
              >
                Continue Browsing
              </Button>
              <Button
                variant="primary"
                size="sm"
                onClick={() => {
                  setReorderResult(null);
                  navigate('/cart');
                }}
              >
                <ShoppingCart className="w-4 h-4 mr-1.5" />
                Go to Cart
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
