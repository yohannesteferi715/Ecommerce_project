import React, { useEffect, useState } from 'react';
import { useSearchParams, useNavigate, Link } from 'react-router-dom';
import {
  CheckCircle2,
  Clock,
  XCircle,
  AlertCircle,
  ArrowRight,
  RotateCw,
  ShoppingBag,
  ExternalLink,
} from 'lucide-react';
import {
  useGetPaymentByReferenceQuery,
  useInitializePaymentMutation,
} from '@/services/paymentsApi';
import { Button } from '@/components/ui/Button';
import { Card, CardBody, CardHeader } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import { formatCurrency } from '@/utils/currency';

export const PaymentReturnPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  // Chapa redirects with merchant_reference, tx_ref, trx_ref or reference
  const merchantRef =
    searchParams.get('merchant_reference') ||
    searchParams.get('tx_ref') ||
    searchParams.get('trx_ref') ||
    searchParams.get('reference') ||
    '';

  const [pollCount, setPollCount] = useState(0);
  const [retryInitiate, { isLoading: isRetrying }] = useInitializePaymentMutation();
  const [retryError, setRetryError] = useState<string | null>(null);

  const {
    data: paymentResponse,
    isLoading,
    isFetching,
    isError,
    error,
    refetch,
  } = useGetPaymentByReferenceQuery(merchantRef, {
    skip: !merchantRef,
    pollingInterval: pollCount < 5 ? 3000 : 0, // poll up to 5 times if pending
  });

  const payment = paymentResponse?.data;
  const rawStatus = (payment?.status || '').toLowerCase();
  const orderPaymentStatus = (payment?.order_payment_status || '').toLowerCase();

  const isSuccess = rawStatus === 'success' || orderPaymentStatus === 'paid';
  const isPending =
    !isSuccess &&
    (rawStatus === 'pending' || rawStatus === 'incomplete' || rawStatus === 'auth_needed');
  const isCancelled =
    !isSuccess && !isPending && (rawStatus === 'cancelled' || rawStatus.includes('cancel'));

  const orderId = payment?.order || payment?.order_id;

  // Stop polling once terminal state is reached
  useEffect(() => {
    if (isSuccess || (!isPending && rawStatus)) {
      setPollCount(100);
    } else if (isPending) {
      setPollCount((prev) => prev + 1);
    }
  }, [isSuccess, isPending, rawStatus, paymentResponse]);

  const handleRetryPayment = async () => {
    if (!orderId) return;
    setRetryError(null);
    try {
      const res = await retryInitiate({
        order_id: orderId,
        return_url: `${window.location.origin}/payment/return`,
      }).unwrap();

      if (res?.data?.checkout_url) {
        window.location.href = res.data.checkout_url;
      } else {
        setRetryError('Unable to generate payment checkout URL. Please try again.');
      }
    } catch (err: unknown) {
      const errorObj = err as { data?: { detail?: string }; error?: string };
      setRetryError(
        errorObj.data?.detail || errorObj.error || 'Failed to restart payment session.'
      );
    }
  };

  if (!merchantRef) {
    return (
      <div className="max-w-md mx-auto py-12 sm:py-16 text-center space-y-4">
        <AlertCircle className="w-12 h-12 text-amber-500 mx-auto" />
        <h2 className="text-2xl font-bold text-gray-900 dark:text-slate-100">Reference Not Found</h2>
        <p className="text-sm text-gray-600 dark:text-slate-400">
          No payment reference was provided in the return URL. If you completed a payment, check your order history.
        </p>
        <div className="pt-4 flex flex-col sm:flex-row gap-3 justify-center">
          <Link to="/orders">
            <Button variant="primary">View My Orders</Button>
          </Link>
          <Link to="/products">
            <Button variant="outline">Continue Shopping</Button>
          </Link>
        </div>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="flex flex-col items-center justify-center py-24 space-y-4">
        <LoadingSpinner size="lg" />
        <h2 className="text-lg font-semibold text-gray-800 dark:text-slate-200">Verifying Payment with Chapa...</h2>
        <p className="text-sm text-gray-500 dark:text-slate-400">
          Securely validating transaction signature and status against official gateway records.
        </p>
      </div>
    );
  }

  if (isError || !payment) {
    return (
      <div className="max-w-md mx-auto py-12 sm:py-16 text-center space-y-4">
        <XCircle className="w-12 h-12 text-red-500 mx-auto" />
        <h2 className="text-2xl font-bold text-gray-900 dark:text-slate-100">Unable to Verify Payment</h2>
        <p className="text-sm text-gray-600 dark:text-slate-400">
          {(error as { data?: { detail?: string } })?.data?.detail ||
            'We were unable to locate or verify this payment reference. Please check your order history.'}
        </p>
        <div className="pt-4 flex flex-col sm:flex-row gap-3 justify-center">
          <Button variant="outline" onClick={() => refetch()}>
            <RotateCw className="w-4 h-4 mr-2" />
            Retry Verification
          </Button>
          <Link to="/orders">
            <Button variant="primary">My Orders</Button>
          </Link>
        </div>
      </div>
    );
  }

  // SUCCESS STATE
  if (isSuccess) {
    return (
      <div className="max-w-xl mx-auto py-6 sm:py-10 space-y-6">
        <div className="text-center space-y-3">
          <div className="w-16 h-16 rounded-full bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mx-auto shadow-sm ring-8 ring-emerald-50/50 dark:ring-emerald-950/30">
            <CheckCircle2 className="w-10 h-10" />
          </div>
          <Badge variant="success" size="md">
            Payment Verified & Completed
          </Badge>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-gray-900 dark:text-slate-100 tracking-tight">
            Thank you for your payment!
          </h1>
          <p className="text-sm text-gray-600 dark:text-slate-300 max-w-md mx-auto">
            Your transaction has been verified with Chapa and your order is now confirmed for fulfillment.
          </p>
        </div>

        <Card className="border-emerald-100 dark:border-emerald-900/60 shadow-sm">
          <CardHeader className="bg-emerald-50/40 dark:bg-emerald-950/40 border-b border-emerald-100 dark:border-emerald-900/60">
            <h3 className="text-sm font-semibold text-emerald-950 dark:text-emerald-300">Payment Receipt Details</h3>
          </CardHeader>
          <CardBody className="divide-y divide-gray-100 dark:divide-slate-800 text-sm">
            <div className="py-2.5 flex flex-wrap justify-between gap-2">
              <span className="text-gray-500 dark:text-slate-400">Order Number</span>
              <span className="font-mono font-semibold text-gray-900 dark:text-slate-100 break-all">{payment.order_number}</span>
            </div>
            <div className="py-2.5 flex flex-wrap justify-between gap-2">
              <span className="text-gray-500 dark:text-slate-400">Merchant Reference</span>
              <span className="font-mono text-gray-700 dark:text-slate-300 break-all">{payment.merchant_reference}</span>
            </div>
            {payment.chapa_reference && (
              <div className="py-2.5 flex flex-wrap justify-between gap-2">
                <span className="text-gray-500 dark:text-slate-400">Chapa Reference</span>
                <span className="font-mono text-gray-700 dark:text-slate-300 break-all">{payment.chapa_reference}</span>
              </div>
            )}
            {payment.payment_method && (
              <div className="py-2.5 flex flex-wrap justify-between gap-2">
                <span className="text-gray-500 dark:text-slate-400">Payment Channel</span>
                <span className="font-medium text-gray-800 dark:text-slate-200 capitalize">
                  {payment.payment_method.replace(/_/g, ' ')}
                </span>
              </div>
            )}
            <div className="py-2.5 flex flex-wrap justify-between items-center gap-2">
              <span className="text-gray-500 dark:text-slate-400">Amount Paid</span>
              <span className="text-lg font-bold text-brand-700 dark:text-brand-400 whitespace-nowrap">
                {formatCurrency(payment.amount, payment.currency)}
              </span>
            </div>
          </CardBody>
        </Card>

        <div className="flex flex-col sm:flex-row gap-3 justify-center pt-2">
          <Button
            variant="primary"
            onClick={() => navigate(orderId ? `/orders/${orderId}` : '/orders')}
            className="flex items-center justify-center gap-2"
          >
            <span>View Order Details</span>
            <ArrowRight className="w-4 h-4" />
          </Button>
          <Link to="/products">
            <Button variant="outline" className="w-full flex items-center justify-center gap-2">
              <ShoppingBag className="w-4 h-4" />
              <span>Continue Shopping</span>
            </Button>
          </Link>
        </div>
      </div>
    );
  }

  // PENDING / PROCESSING STATE
  if (isPending) {
    return (
      <div className="max-w-xl mx-auto py-6 sm:py-10 space-y-6">
        <div className="text-center space-y-3">
          <div className="w-16 h-16 rounded-full bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 flex items-center justify-center mx-auto shadow-sm ring-8 ring-amber-50/50 dark:ring-amber-950/30">
            <Clock className="w-10 h-10 animate-pulse" />
          </div>
          <Badge variant="warning" size="md">
            Payment Processing
          </Badge>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-slate-100">
            Awaiting Gateway Confirmation
          </h1>
          <p className="text-sm text-gray-600 dark:text-slate-300 max-w-md mx-auto">
            We are confirming the payment with your financial provider (Telebirr, CBE Birr, or Card).
            This page automatically checks for updates.
          </p>
        </div>

        <Card className="border-amber-100 dark:border-amber-900/60">
          <CardBody className="space-y-4 text-sm">
            <div className="flex flex-wrap justify-between gap-2 border-b border-gray-100 dark:border-slate-800 pb-2">
              <span className="text-gray-500 dark:text-slate-400">Order Number</span>
              <span className="font-mono font-semibold text-gray-900 dark:text-slate-100 break-all">{payment.order_number}</span>
            </div>
            <div className="flex flex-wrap justify-between gap-2 border-b border-gray-100 dark:border-slate-800 pb-2">
              <span className="text-gray-500 dark:text-slate-400">Amount</span>
              <span className="font-bold text-gray-900 dark:text-slate-100 whitespace-nowrap">
                {formatCurrency(payment.amount, payment.currency)}
              </span>
            </div>
            <div className="flex justify-between items-center text-xs text-gray-500 dark:text-slate-400 pt-1">
              <span>Status Check:</span>
              <span className="flex items-center gap-1.5 font-medium text-amber-700 dark:text-amber-300">
                {isFetching ? (
                  <>
                    <RotateCw className="w-3.5 h-3.5 animate-spin" />
                    Checking gateway...
                  </>
                ) : (
                  <>Auto-refreshing</>
                )}
              </span>
            </div>
          </CardBody>
        </Card>

        <div className="flex flex-col sm:flex-row gap-3 justify-center pt-2">
          <Button
            variant="outline"
            onClick={() => refetch()}
            disabled={isFetching}
            className="flex items-center justify-center gap-2"
          >
            <RotateCw className={`w-4 h-4 ${isFetching ? 'animate-spin' : ''}`} />
            <span>Check Status Now</span>
          </Button>
          {payment.checkout_url && (
            <a
              href={payment.checkout_url}
              className="inline-flex items-center justify-center px-4 py-2 text-sm font-medium rounded-lg text-white bg-brand-600 hover:bg-brand-700 shadow-sm"
            >
              <span>Return to Checkout</span>
              <ExternalLink className="w-4 h-4 ml-1.5" />
            </a>
          )}
          <Button
            variant="secondary"
            onClick={() => navigate(orderId ? `/orders/${orderId}` : '/orders')}
          >
            View Order
          </Button>
        </div>
      </div>
    );
  }

  // FAILED / CANCELLED STATE
  return (
    <div className="max-w-xl mx-auto py-6 sm:py-10 space-y-6">
      <div className="text-center space-y-3">
        <div className="w-16 h-16 rounded-full bg-red-50 dark:bg-rose-950/60 text-red-600 dark:text-rose-400 flex items-center justify-center mx-auto shadow-sm ring-8 ring-red-50/50 dark:ring-rose-950/30">
          <XCircle className="w-10 h-10" />
        </div>
        <Badge variant="danger" size="md">
          {isCancelled ? 'Payment Cancelled' : 'Payment Failed'}
        </Badge>
        <h1 className="text-2xl font-bold text-gray-900 dark:text-slate-100">
          {isCancelled
            ? 'You cancelled the payment'
            : 'Payment could not be processed'}
        </h1>
        <p className="text-sm text-gray-600 dark:text-slate-300 max-w-md mx-auto">
          No charges were finalized on your account. Your order is preserved and you can retry
          with Chapa or choose an alternative method anytime.
        </p>
      </div>

      {retryError && (
        <div className="p-3 bg-red-50 dark:bg-rose-950/50 text-red-700 dark:text-rose-300 text-sm rounded-lg border border-red-200 dark:border-rose-800">
          {retryError}
        </div>
      )}

      <Card className="border-red-100 dark:border-rose-900/60">
        <CardBody className="divide-y divide-gray-100 dark:divide-slate-800 text-sm">
          <div className="py-2.5 flex flex-wrap justify-between gap-2">
            <span className="text-gray-500 dark:text-slate-400">Order</span>
            <span className="font-mono font-semibold text-gray-900 dark:text-slate-100 break-all">{payment.order_number}</span>
          </div>
          <div className="py-2.5 flex flex-wrap justify-between gap-2">
            <span className="text-gray-500 dark:text-slate-400">Amount</span>
            <span className="font-bold text-gray-900 dark:text-slate-100 whitespace-nowrap">
              {formatCurrency(payment.amount, payment.currency)}
            </span>
          </div>
          <div className="py-2.5 flex flex-wrap justify-between gap-2">
            <span className="text-gray-500 dark:text-slate-400">Reference</span>
            <span className="font-mono text-gray-700 dark:text-slate-300 break-all">{payment.merchant_reference}</span>
          </div>

          {/* Test Mode Simulation Tips */}
          <div className="pt-3">
            <div className="p-3 bg-amber-50 dark:bg-amber-950/40 rounded-lg border border-amber-200 dark:border-amber-800/70 text-xs text-amber-900 dark:text-amber-200 space-y-1">
              <p className="font-semibold text-amber-800 dark:text-amber-300">Testing in Chapa Test Mode?</p>
              <p className="text-[11px] text-amber-800 dark:text-amber-300">
                • <strong>Telebirr / CBE Birr</strong>: Use test phone <code className="bg-amber-100 dark:bg-amber-900 px-1 py-0.5 rounded font-mono font-bold text-amber-900 dark:text-amber-100">0900123456</code> (OTP: <code className="bg-amber-100 dark:bg-amber-900 px-1 py-0.5 rounded font-mono font-bold text-amber-900 dark:text-amber-100">12345</code>)<br />
                • <strong>Test Card</strong>: Use card <code className="bg-amber-100 dark:bg-amber-900 px-1 py-0.5 rounded font-mono font-bold text-amber-900 dark:text-amber-100">4242 4242 4242 4242</code> (Exp: <code className="bg-amber-100 dark:bg-amber-900 px-1 py-0.5 rounded font-mono font-bold text-amber-900 dark:text-amber-100">12/28</code>, CVV: <code className="bg-amber-100 dark:bg-amber-900 px-1 py-0.5 rounded font-mono font-bold text-amber-900 dark:text-amber-100">123</code>)<br />
                <em className="text-amber-700 dark:text-amber-400">Note: Entering personal phone numbers in test mode will intentionally simulate a failed payment.</em>
              </p>
            </div>
          </div>
        </CardBody>
      </Card>

      <div className="flex flex-col sm:flex-row gap-3 justify-center pt-2">
        <Button
          variant="primary"
          onClick={handleRetryPayment}
          disabled={isRetrying}
          className="flex items-center justify-center gap-2"
        >
          {isRetrying ? (
            <>
              <LoadingSpinner size="sm" />
              <span>Connecting to Chapa...</span>
            </>
          ) : (
            <>
              <RotateCw className="w-4 h-4" />
              <span>Retry Payment with Chapa</span>
            </>
          )}
        </Button>
        <Button
          variant="outline"
          onClick={() => navigate(orderId ? `/orders/${orderId}` : '/orders')}
        >
          View Order
        </Button>
      </div>
    </div>
  );
};
