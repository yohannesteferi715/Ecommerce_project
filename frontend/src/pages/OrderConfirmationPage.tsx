import React, { useState } from 'react';
import { useParams, useLocation, Link } from 'react-router-dom';
import { CheckCircle2, Package, MapPin, ArrowRight, CreditCard, AlertCircle } from 'lucide-react';
import { useGetOrderByIdQuery } from '@/services/ordersApi';
import { useInitializePaymentMutation } from '@/services/paymentsApi';
import type { OrderDetail } from '@/types/orders';
import { Card, CardBody, CardHeader } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import { formatCurrency, normalizeCurrencyCode } from '@/utils/currency';

export const OrderConfirmationPage: React.FC = () => {
  const { orderId } = useParams<{ orderId: string }>();
  const location = useLocation();

  // Try to use order passed in route state for instant display, or fetch via RTK Query
  const stateOrder = location.state?.order as OrderDetail | undefined;
  const initialPaymentError = location.state?.paymentError as string | undefined;

  const [initializePayment, { isLoading: isInitiatingPayment }] = useInitializePaymentMutation();
  const [payError, setPayError] = useState<string | null>(initialPaymentError || null);

  const {
    data: fetchedOrder,
    isLoading,
    isError,
  } = useGetOrderByIdQuery(orderId || '', {
    skip: Boolean(stateOrder) || !orderId,
  });

  const order = stateOrder || fetchedOrder;

  const handlePayNow = async () => {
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
      setPayError(errObj?.data?.detail || errObj?.error || 'Failed to initialize payment.');
    }
  };

  if (isLoading) {
    return (
      <div className="flex flex-col items-center justify-center py-24 space-y-4">
        <LoadingSpinner size="lg" />
        <p className="text-sm text-gray-500">Retrieving confirmed order records...</p>
      </div>
    );
  }

  if (isError || !order) {
    return (
      <div className="max-w-md mx-auto py-16 text-center space-y-4">
        <h2 className="text-2xl font-bold text-gray-900 dark:text-slate-100">Order Information Unavailable</h2>
        <p className="text-sm text-gray-500 dark:text-slate-400">
          We could not load details for this order. It may have been relocated or your session expired.
        </p>
        <Link to="/products">
          <Button variant="primary">Return to Catalog</Button>
        </Link>
      </div>
    );
  }

  const { shipping_address } = order;

  return (
    <div className="max-w-3xl mx-auto space-y-8 py-4">
      {/* Success banner */}
      <div className="text-center space-y-3">
        <div className="w-16 h-16 rounded-full bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mx-auto shadow-sm ring-8 ring-emerald-50/50 dark:ring-emerald-950/30">
          <CheckCircle2 className="w-10 h-10" />
        </div>
        <h1 className="text-3xl font-extrabold text-gray-900 dark:text-slate-100 tracking-tight">
          Order Confirmed!
        </h1>
        <p className="text-sm text-gray-600 dark:text-slate-300 max-w-md mx-auto">
          Thank you for your order. We have received your purchase and the backend transaction has completed successfully.
        </p>
        <div className="inline-flex flex-wrap justify-center items-center gap-2 bg-gray-100 dark:bg-slate-800 px-4 py-2 rounded-xl text-sm font-medium text-gray-800 dark:text-slate-200 border border-gray-200 dark:border-slate-700 max-w-full">
          <span>Order Number:</span>
          <span className="font-mono font-bold text-brand-700 dark:text-brand-400 break-all">{order.order_number}</span>
        </div>
      </div>

      {/* Order Status & Key Badges */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="p-4 bg-white dark:bg-slate-900 rounded-xl border border-gray-200 dark:border-slate-800 text-center space-y-1 shadow-sm">
          <p className="text-xs text-gray-500 dark:text-slate-400 font-medium">Order Status</p>
          <Badge variant="warning" size="md">
            {order.status.toUpperCase()}
          </Badge>
        </div>

        <div className="p-4 bg-white dark:bg-slate-900 rounded-xl border border-gray-200 dark:border-slate-800 text-center space-y-1 shadow-sm">
          <p className="text-xs text-gray-500 dark:text-slate-400 font-medium">Payment Status</p>
          <Badge variant="default" size="md">
            {order.payment_status.toUpperCase()}
          </Badge>
        </div>

        <div className="p-4 bg-white dark:bg-slate-900 rounded-xl border border-gray-200 dark:border-slate-800 text-center space-y-1 shadow-sm">
          <p className="text-xs text-gray-500 dark:text-slate-400 font-medium">Fulfillment</p>
          <Badge variant="info" size="md">
            {order.fulfillment_status.toUpperCase()}
          </Badge>
        </div>
      </div>

      {/* Online Payment Callout if Unpaid */}
      {order.payment_status !== 'paid' && order.status !== 'cancelled' && (
        <Card className="border-purple-200 dark:border-purple-800/70 bg-purple-50/30 dark:bg-purple-950/30">
          <CardBody className="p-5 flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="space-y-1 text-center sm:text-left">
              <h3 className="font-bold text-gray-900 dark:text-slate-100 text-base flex items-center justify-center sm:justify-start gap-2">
                <CreditCard className="w-5 h-5 text-purple-600 dark:text-purple-400" />
                <span>Complete Payment Online with Chapa</span>
              </h3>
              <p className="text-xs text-gray-600 dark:text-slate-300">
                Pay seamlessly with Telebirr, CBE Birr, Awash Birr, or Credit/Debit Card.
              </p>
              {payError && (
                <p className="text-xs text-red-600 dark:text-red-400 pt-1 flex items-center gap-1">
                  <AlertCircle className="w-3.5 h-3.5" />
                  <span>{payError}</span>
                </p>
              )}
            </div>
            <Button
              variant="primary"
              size="md"
              className="w-full sm:w-auto shrink-0 shadow-sm"
              disabled={isInitiatingPayment}
              isLoading={isInitiatingPayment}
              onClick={handlePayNow}
            >
              <CreditCard className="w-4 h-4 mr-2" />
              <span>Pay Now with Chapa</span>
            </Button>
          </CardBody>
        </Card>
      )}

      {/* Order Items & Breakdown */}
      <Card>
        <CardHeader className="flex items-center gap-2">
          <Package className="w-5 h-5 text-brand-600 dark:text-brand-400" />
          <h3 className="font-bold text-gray-900 dark:text-slate-100 text-base">Purchased Items</h3>
        </CardHeader>
        <CardBody className="divide-y divide-gray-100 dark:divide-slate-800">
          {order.items.map((item) => (
            <div key={item.id} className="py-3 flex items-start sm:items-center justify-between gap-3 text-sm">
              <div className="min-w-0 flex-1">
                <p className="font-medium text-gray-900 dark:text-slate-100 break-words">{item.product_name}</p>
                <p className="text-xs text-gray-500 dark:text-slate-400 font-mono break-all">
                  SKU: {item.sku} • Qty: {item.quantity} × {formatCurrency(item.unit_price, order.currency)}
                </p>
              </div>
              <span className="font-semibold text-gray-900 dark:text-slate-100 whitespace-nowrap shrink-0">
                {formatCurrency(item.line_total, order.currency)}
              </span>
            </div>
          ))}

          {/* Totals */}
          <div className="pt-4 space-y-2 text-sm">
            <div className="flex justify-between gap-2 text-gray-600 dark:text-slate-400">
              <span>Subtotal</span>
              <span className="font-medium text-gray-900 dark:text-slate-100 whitespace-nowrap">{formatCurrency(order.subtotal, order.currency)}</span>
            </div>
            <div className="flex justify-between gap-2 text-gray-600 dark:text-slate-400">
              <span>Shipping Fee</span>
              <span className="font-medium text-gray-900 dark:text-slate-100 whitespace-nowrap">{formatCurrency(order.shipping_fee, order.currency)}</span>
            </div>
            <div className="flex justify-between gap-2 text-gray-600 dark:text-slate-400">
              <span>Tax</span>
              <span className="font-medium text-gray-900 dark:text-slate-100 whitespace-nowrap">{formatCurrency(order.tax_amount, order.currency)}</span>
            </div>
            <div className="flex flex-wrap justify-between gap-2 text-base font-bold text-gray-900 dark:text-slate-100 pt-2 border-t border-gray-100 dark:border-slate-800">
              <span>Total ({normalizeCurrencyCode(order.currency)})</span>
              <span className="text-lg sm:text-xl text-brand-600 dark:text-brand-400 whitespace-nowrap">{formatCurrency(order.total, order.currency)}</span>
            </div>
          </div>
        </CardBody>
      </Card>

      {/* Shipping Address Snapshot */}
      {shipping_address && (
        <Card>
          <CardHeader className="flex items-center gap-2">
            <MapPin className="w-5 h-5 text-brand-600 dark:text-brand-400" />
            <h3 className="font-bold text-gray-900 dark:text-slate-100 text-base">Shipping Destination</h3>
          </CardHeader>
          <CardBody className="text-sm text-gray-700 dark:text-slate-300 space-y-1">
            <p className="font-semibold text-gray-900 dark:text-slate-100">{shipping_address.full_name}</p>
            <p>{shipping_address.line1}</p>
            {shipping_address.line2 && <p>{shipping_address.line2}</p>}
            <p>
              {shipping_address.city}
              {shipping_address.state ? `, ${shipping_address.state}` : ''} {shipping_address.postal_code}
            </p>
            <p className="font-medium text-gray-800 dark:text-slate-200">{shipping_address.country}</p>
            {shipping_address.phone && (
              <p className="text-xs text-gray-500 dark:text-slate-400 pt-1">Phone: {shipping_address.phone}</p>
            )}
          </CardBody>
        </Card>
      )}

      {/* Action buttons */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-2">
        <Link to="/products" className="w-full sm:w-auto">
          <Button variant="outline" className="w-full sm:w-auto">
            Continue Shopping
          </Button>
        </Link>
        <Link to="/orders" className="w-full sm:w-auto">
          <Button variant="primary" className="w-full sm:w-auto flex items-center justify-center gap-2">
            <span>View All Orders</span>
            <ArrowRight className="w-4 h-4" />
          </Button>
        </Link>
      </div>
    </div>
  );
};
