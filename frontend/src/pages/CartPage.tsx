import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ShoppingBag, ArrowLeft, LogIn } from 'lucide-react';
import {
  useClearCartMutation,
  useGetCartQuery,
  useRemoveItemMutation,
  useSetQuantityMutation,
} from '@/services/cartApi';
import { useAppSelector } from '@/store/hooks';
import { selectIsAuthenticated, selectIsHydrating } from '@/store/slices/authSlice';
import { CartItemRow } from '@/components/cart/CartItemRow';
import { CartSummary } from '@/components/cart/CartSummary';
import { Button } from '@/components/ui/Button';
import { Alert } from '@/components/ui/Alert';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';

export const CartPage: React.FC = () => {
  const navigate = useNavigate();
  const isAuthenticated = useAppSelector(selectIsAuthenticated);
  const isHydrating = useAppSelector(selectIsHydrating);

  const {
    data: cart,
    isLoading: isCartLoading,
    isError: isCartError,
    refetch,
  } = useGetCartQuery(undefined, {
    skip: !isAuthenticated,
  });

  const [setQuantity, { isLoading: isUpdatingQuantity }] =
    useSetQuantityMutation();
  const [removeItem, { isLoading: isRemovingItem }] = useRemoveItemMutation();
  const [clearCart, { isLoading: isClearingCart }] = useClearCartMutation();

  const [actionError, setActionError] = useState<string | null>(null);
  const [activeItemId, setActiveItemId] = useState<number | null>(null);

  const handleUpdateQuantity = async (itemId: number, newQty: number) => {
    setActionError(null);
    setActiveItemId(itemId);
    try {
      await setQuantity({ itemId, quantity: newQty }).unwrap();
    } catch (err: unknown) {
      if (typeof err === 'object' && err !== null && 'data' in err) {
        const errorData = (err as { data: Record<string, unknown> }).data;
        setActionError(
          typeof errorData.detail === 'string'
            ? errorData.detail
            : 'Unable to update item quantity.'
        );
      } else {
        setActionError('Failed to communicate with cart service.');
      }
    } finally {
      setActiveItemId(null);
    }
  };

  const handleRemoveItem = async (itemId: number) => {
    setActionError(null);
    setActiveItemId(itemId);
    try {
      await removeItem(itemId).unwrap();
    } catch (err: unknown) {
      if (typeof err === 'object' && err !== null && 'data' in err) {
        const errorData = (err as { data: Record<string, unknown> }).data;
        setActionError(
          typeof errorData.detail === 'string'
            ? errorData.detail
            : 'Unable to remove item.'
        );
      } else {
        setActionError('Failed to communicate with cart service.');
      }
    } finally {
      setActiveItemId(null);
    }
  };

  const handleClearCart = async () => {
    if (window.confirm('Are you sure you want to remove all items from your cart?')) {
      setActionError(null);
      try {
        await clearCart().unwrap();
      } catch {
        setActionError('Failed to clear cart.');
      }
    }
  };

  if (isHydrating) {
    return (
      <div className="flex flex-col items-center justify-center py-24 space-y-4">
        <LoadingSpinner size="lg" />
        <p className="text-sm text-gray-500">Checking your shopping bag...</p>
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <div className="max-w-md mx-auto py-16 text-center space-y-4">
        <div className="w-16 h-16 rounded-full bg-brand-50 dark:bg-brand-950/60 text-brand-600 dark:text-brand-400 flex items-center justify-center mx-auto shadow-sm">
          <ShoppingBag className="w-8 h-8" />
        </div>
        <h2 className="text-2xl font-bold text-gray-900 dark:text-slate-100">Your Cart Awaits</h2>
        <p className="text-sm text-gray-500 dark:text-slate-400">
          Sign in to access your persistent shopping cart and synchronize your items across devices.
        </p>
        <div className="pt-2 flex flex-wrap justify-center gap-3">
          <Button
            variant="primary"
            onClick={() => navigate('/login', { state: { from: { pathname: '/cart' } } })}
            className="flex items-center gap-2"
          >
            <LogIn className="w-4 h-4" />
            <span>Sign In to View Cart</span>
          </Button>
          <Link to="/products">
            <Button variant="outline">Browse Catalog</Button>
          </Link>
        </div>
      </div>
    );
  }

  if (isCartLoading) {
    return (
      <div className="flex flex-col items-center justify-center py-24 space-y-4">
        <LoadingSpinner size="lg" />
        <p className="text-sm text-gray-500">Loading your cart items...</p>
      </div>
    );
  }

  if (isCartError) {
    return (
      <div className="max-w-xl mx-auto py-12 space-y-4">
        <Alert type="error" title="Failed to Load Cart">
          Unable to retrieve your shopping cart from the server.
        </Alert>
        <div className="text-center">
          <Button variant="outline" onClick={() => refetch()}>
            Retry
          </Button>
        </div>
      </div>
    );
  }

  const items = cart?.items || [];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-gray-200 dark:border-slate-800">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-gray-900 dark:text-slate-100 tracking-tight">
            Shopping Cart
          </h1>
          <p className="text-xs sm:text-sm text-gray-500 dark:text-slate-400 mt-1">
            {items.length === 0
              ? 'Your cart is currently empty'
              : `${cart?.total_units || 0} ${
                  cart?.total_units === 1 ? 'unit' : 'units'
                } in your bag`}
          </p>
        </div>

        <Link
          to="/products"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-brand-600 dark:text-brand-400 hover:text-brand-700 dark:hover:text-brand-300"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Continue Shopping</span>
        </Link>
      </div>

      {actionError && (
        <Alert type="error" title="Cart Update Failed">
          {actionError}
        </Alert>
      )}

      {items.length === 0 ? (
        <div
          data-testid="cart-empty-state"
          className="bg-white dark:bg-slate-900 rounded-2xl border border-gray-200 dark:border-slate-800 py-16 px-4 text-center space-y-4"
        >
          <div className="w-16 h-16 rounded-full bg-gray-100 dark:bg-slate-800 text-gray-400 dark:text-slate-500 flex items-center justify-center mx-auto">
            <ShoppingBag className="w-8 h-8" />
          </div>
          <h3 className="text-xl font-semibold text-gray-900 dark:text-slate-100">Your bag is empty</h3>
          <p className="text-sm text-gray-500 dark:text-slate-400 max-w-sm mx-auto">
            Looking for something special? Explore our wide range of products and discover great deals.
          </p>
          <div className="pt-2">
            <Link to="/products">
              <Button variant="primary">Browse Catalog</Button>
            </Link>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Cart items list */}
          <div className="lg:col-span-8 space-y-3">
            {items.map((item) => (
              <CartItemRow
                key={item.id}
                item={item}
                onUpdateQuantity={handleUpdateQuantity}
                onRemoveItem={handleRemoveItem}
                isUpdating={activeItemId === item.id && isUpdatingQuantity}
                isRemoving={activeItemId === item.id && isRemovingItem}
              />
            ))}
          </div>

          {/* Cart Summary */}
          {cart && (
            <div className="lg:col-span-4">
              <CartSummary
                cart={cart}
                onClearCart={handleClearCart}
                isClearing={isClearingCart}
              />
            </div>
          )}
        </div>
      )}
    </div>
  );
};
