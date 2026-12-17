import React, { useState, useEffect, useRef } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { Lock, ArrowLeft, ShieldCheck, AlertCircle } from 'lucide-react';
import { useGetCartQuery } from '@/services/cartApi';
import { useCheckoutMutation } from '@/services/ordersApi';
import type { ShippingAddress } from '@/types/orders';
import { ShippingAddressForm } from '@/components/checkout/ShippingAddressForm';
import { CheckoutReview } from '@/components/checkout/CheckoutReview';
import { PaymentMethodSelector } from '@/components/checkout/PaymentMethodSelector';
import { useInitializePaymentMutation } from '@/services/paymentsApi';
import { Button } from '@/components/ui/Button';
import { Alert } from '@/components/ui/Alert';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';

const ADDRESS_STORAGE_KEY = 'shophub_saved_shipping_address';

/** Full-viewport overlay shown while order is being created or payment is initializing */
const PaymentProcessingOverlay: React.FC<{ statusText: string | null }> = ({ statusText }) => (
  <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-white/95 dark:bg-slate-950/95 backdrop-blur-sm">
    <div className="flex flex-col items-center gap-6 max-w-sm text-center px-6">
      {/* Animated lock icon */}
      <div className="relative">
        <div className="w-20 h-20 rounded-full bg-brand-50 dark:bg-brand-950/60 flex items-center justify-center">
          <Lock className="w-9 h-9 text-brand-600 dark:text-brand-400" />
        </div>
        <div className="absolute -inset-1 rounded-full border-4 border-brand-200 dark:border-brand-800 border-t-brand-600 dark:border-t-brand-400 animate-spin" />
      </div>

      <div className="space-y-2">
        <h2 className="text-xl font-bold text-gray-900 dark:text-slate-100">
          {statusText || 'Processing your order...'}
        </h2>
        <p className="text-sm text-gray-500 dark:text-slate-400">
          Please do not close or refresh this page.
        </p>
      </div>

      {/* Step indicators */}
      <div className="w-full space-y-2 pt-2">
        <div className="flex items-center gap-3 text-sm">
          <div className="w-5 h-5 rounded-full bg-brand-600 flex items-center justify-center flex-shrink-0">
            <svg className="w-3 h-3 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
            </svg>
          </div>
          <span className="text-gray-700 dark:text-slate-300">Order confirmed & reserved</span>
        </div>
        <div className="flex items-center gap-3 text-sm">
          <div className="w-5 h-5 rounded-full border-2 border-brand-400 flex items-center justify-center flex-shrink-0">
            <div className="w-2 h-2 rounded-full bg-brand-500 animate-pulse" />
          </div>
          <span className="text-gray-500 dark:text-slate-400">Connecting to Chapa Checkout...</span>
        </div>
        <div className="flex items-center gap-3 text-sm opacity-40">
          <div className="w-5 h-5 rounded-full border-2 border-gray-300 dark:border-slate-600 flex-shrink-0" />
          <span className="text-gray-400 dark:text-slate-500">Secure payment</span>
        </div>
      </div>

      <p className="text-xs text-gray-400 dark:text-slate-500 mt-2">
        🔒 Your connection is encrypted and secure
      </p>
    </div>
  </div>
);

export const CheckoutPage: React.FC = () => {
  const navigate = useNavigate();

  // Load cart state
  const { data: cart, isLoading: isCartLoading, isError: isCartError } = useGetCartQuery();
  const [submitCheckout, { isLoading: isSubmitting }] = useCheckoutMutation();
  const [initializePayment, { isLoading: isInitializingPayment }] = useInitializePaymentMutation();

  const [paymentMethod, setPaymentMethod] = useState<'chapa' | 'cod'>('chapa');
  const [checkoutStatusText, setCheckoutStatusText] = useState<string | null>(null);
  // Local flag to cover the timing gap between submitCheckout completing
  // (which clears the cart) and initializePayment starting. Without this,
  // the empty-cart guard fires and shows "Your Cart is Empty".
  const [isProcessingPayment, setIsProcessingPayment] = useState(false);

  // Stable idempotency key generated once per checkout session
  const idempotencyKeyRef = useRef<string>(
    typeof crypto !== 'undefined' && crypto.randomUUID
      ? crypto.randomUUID()
      : `idemp_${Date.now()}_${Math.random().toString(36).substring(2, 10)}`
  );

  // Address form state with local storage persistence
  const [address, setAddress] = useState<ShippingAddress>(() => {
    try {
      const saved = localStorage.getItem(ADDRESS_STORAGE_KEY);
      if (saved) return JSON.parse(saved);
    } catch {
      // Ignore storage errors
    }
    return {
      full_name: '',
      line1: '',
      line2: '',
      city: '',
      state: '',
      postal_code: '',
      country: '',
      phone: '',
    };
  });

  const [fieldErrors, setFieldErrors] = useState<{
    [K in keyof ShippingAddress]?: string;
  }>({});
  const [submissionError, setSubmissionError] = useState<string | null>(null);

  // Update storage whenever address changes
  useEffect(() => {
    try {
      localStorage.setItem(ADDRESS_STORAGE_KEY, JSON.stringify(address));
    } catch {
      // Storage unavailable
    }
  }, [address]);

  const validateAddress = (): boolean => {
    const errors: { [K in keyof ShippingAddress]?: string } = {};

    if (!address.full_name.trim()) errors.full_name = 'Full name is required';
    if (!address.line1.trim()) errors.line1 = 'Street address is required';
    if (!address.city.trim()) errors.city = 'City is required';
    if (!address.postal_code.trim()) errors.postal_code = 'Postal code is required';

    if (!address.country.trim()) {
      errors.country = 'Country is required';
    } else if (address.country.trim().length < 2) {
      errors.country = 'Country must be at least 2 characters';
    }

    // Phone is required for Chapa and delivery — must be a valid Ethiopian or international number
    const rawPhone = (address.phone || '').trim().replace(/[\s\-().]/g, '');
    if (!rawPhone) {
      errors.phone = 'Phone number is required for delivery and payment';
    } else if (!/^\+?[0-9]{7,15}$/.test(rawPhone)) {
      errors.phone = 'Enter a valid phone number (e.g. 0911223344 or +251911223344)';
    }

    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handlePlaceOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmissionError(null);

    const isProcessing = isSubmitting || isInitializingPayment || isProcessingPayment;
    if (isProcessing) return; // Prevent double submission

    if (!validateAddress()) {
      return;
    }

    if (!cart || cart.items.length === 0) {
      setSubmissionError('Your cart is empty. Please add items before checking out.');
      return;
    }

    try {
      setIsProcessingPayment(true);
      setCheckoutStatusText('Creating your order...');
      const order = await submitCheckout({
        idempotency_key: idempotencyKeyRef.current,
        cart_id: cart.id ?? undefined,
        shipping_address: {
          full_name: address.full_name.trim(),
          line1: address.line1.trim(),
          line2: address.line2?.trim() || '',
          city: address.city.trim(),
          state: address.state?.trim() || '',
          postal_code: address.postal_code.trim(),
          country: address.country.trim(),
          phone: address.phone?.trim() || '',
        },
      }).unwrap();

      if (paymentMethod === 'chapa') {
        setCheckoutStatusText('Connecting to Chapa Hosted Checkout...');
        try {
          const returnUrl = `${window.location.origin}/payment/return`;
          const paymentResult = await initializePayment({
            order_id: order.id,
            return_url: returnUrl,
          }).unwrap();

          if (paymentResult?.data?.checkout_url) {
            window.location.href = paymentResult.data.checkout_url;
            return;
          }
        } catch (initErr: unknown) {
          console.error('Payment initialization error:', initErr);
          const initDetail =
            typeof initErr === 'object' &&
            initErr !== null &&
            'data' in initErr &&
            typeof (initErr as { data?: { detail?: unknown } }).data?.detail === 'string'
              ? (initErr as { data: { detail: string } }).data.detail
              : null;
          navigate(`/checkout/confirmation/${order.id}`, {
            state: {
              order,
              paymentError: initDetail
                ? `Order placed, but payment could not start: ${initDetail}`
                : 'Order placed successfully, but could not connect to payment gateway. You can retry paying from your order page.',
            },
            replace: true,
          });
          return;
        }
      }

      // Navigate to confirmation only when backend confirms the order exists
      navigate(`/checkout/confirmation/${order.id}`, {
        state: { order },
        replace: true,
      });
    } catch (err: unknown) {
      setIsProcessingPayment(false);
      setCheckoutStatusText(null);
      if (typeof err === 'object' && err !== null && 'data' in err) {
        const errorData = (err as { data: Record<string, unknown> }).data;
        if (typeof errorData === 'object' && errorData !== null) {
          if ('detail' in errorData && typeof errorData.detail === 'string') {
            setSubmissionError(errorData.detail);
          } else if ('shipping_address' in errorData) {
            const addrErrors = errorData.shipping_address as Record<string, string[]>;
            const newFieldErrors: { [K in keyof ShippingAddress]?: string } = {};
            Object.entries(addrErrors).forEach(([k, v]) => {
              newFieldErrors[k as keyof ShippingAddress] = Array.isArray(v) ? v.join(' ') : String(v);
            });
            setFieldErrors(newFieldErrors);
            setSubmissionError('Please correct the address errors indicated below.');
          } else {
            setSubmissionError('Checkout submission failed. Please verify your details.');
          }
        }
      } else {
        setSubmissionError('A network error occurred. Please try again.');
      }
    }
  };

  if (isCartLoading) {
    return (
      <div className="flex flex-col items-center justify-center py-24 space-y-4">
        <LoadingSpinner size="lg" />
        <p className="text-sm text-gray-500">Preparing secure checkout...</p>
      </div>
    );
  }

  // While we are submitting the order OR awaiting Chapa's checkout URL,
  // the backend has already cleared the cart — do NOT show "Your Cart is Empty" or the footer.
  // Show a professional, full-screen fixed overlay covering everything.
  if (isSubmitting || isInitializingPayment || isProcessingPayment) {
    return <PaymentProcessingOverlay statusText={checkoutStatusText} />;
  }

  if (isCartError || !cart || cart.items.length === 0) {
    return (
      <div className="max-w-md mx-auto py-16 text-center space-y-4">
        <AlertCircle className="w-12 h-12 text-amber-500 mx-auto" />
        <h2 className="text-2xl font-bold text-gray-900 dark:text-slate-100">Your Cart is Empty</h2>
        <p className="text-sm text-gray-500 dark:text-slate-400">
          You must have at least one valid item in your bag before proceeding to checkout.
        </p>
        <div className="pt-2">
          <Link to="/products">
            <Button variant="primary">Return to Catalog</Button>
          </Link>
        </div>
      </div>
    );
  }

  const hasUnavailableItems = cart.items.some(
    (item) => !item.availability.available || item.quantity > item.availability.stock
  );

  return (
    <div className="space-y-6">
      {/* Checkout Header */}
      <div className="flex items-center justify-between pb-4 border-b border-gray-200 dark:border-slate-800">
        <div className="flex items-center gap-3">
          <Link
            to="/cart"
            className="p-1.5 rounded-lg text-gray-500 dark:text-slate-400 hover:text-gray-900 dark:hover:text-slate-100 hover:bg-gray-100 dark:hover:bg-slate-800 transition-colors"
            title="Back to cart"
          >
            <ArrowLeft className="w-5 h-5" />
          </Link>
          <div className="min-w-0">
            <h1 className="text-xl sm:text-3xl font-extrabold text-gray-900 dark:text-slate-100 tracking-tight flex items-center gap-2">
              <Lock className="w-5 h-5 text-brand-600 shrink-0" />
              <span>Secure Checkout</span>
            </h1>
            <p className="text-xs sm:text-sm text-gray-500 dark:text-slate-400">
              Complete your order with verified stock reservation
            </p>
          </div>
        </div>
      </div>

      {submissionError && (
        <Alert type="error" title="Checkout Error">
          {submissionError}
        </Alert>
      )}

      {hasUnavailableItems && (
        <Alert type="warning" title="Inventory Warning">
          Some items in your cart exceed current stock or are unavailable. Please return to your{' '}
          <Link to="/cart" className="font-semibold underline">
            Shopping Cart
          </Link>{' '}
          to adjust quantities.
        </Alert>
      )}

      <form onSubmit={handlePlaceOrder} noValidate>
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
          {/* Left Column: Shipping Address & Payment Method */}
          <div className="lg:col-span-7 space-y-6">
            <ShippingAddressForm
              address={address}
              onChange={setAddress}
              errors={fieldErrors}
              disabled={isSubmitting || isInitializingPayment}
            />

            <PaymentMethodSelector
              selectedMethod={paymentMethod}
              onSelect={setPaymentMethod}
              disabled={isSubmitting || isInitializingPayment}
            />
          </div>

          {/* Right Column: Order Review & Submit */}
          <div className="lg:col-span-5 space-y-4">
            <CheckoutReview cart={cart} />

            <Button
              type="submit"
              variant="primary"
              size="lg"
              disabled={isSubmitting || isInitializingPayment || hasUnavailableItems}
              isLoading={isSubmitting || isInitializingPayment}
              className="w-full flex items-center justify-center gap-2 shadow-md py-3 text-base"
            >
              <ShieldCheck className="w-5 h-5" />
              <span>
                {isSubmitting || isInitializingPayment
                  ? checkoutStatusText || 'Processing Transaction...'
                  : paymentMethod === 'chapa'
                  ? 'Place Order & Pay with Chapa'
                  : 'Place Order'}
              </span>
            </Button>

            <p className="text-xs text-center text-gray-400">
              By placing your order, you authorize the backend transactional reservation and checkout process.
            </p>
          </div>
        </div>
      </form>
    </div>
  );
};
