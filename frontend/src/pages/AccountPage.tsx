import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  User,
  Mail,
  ShieldCheck,
  Package,
  ShoppingBag,
  LogOut,
  ChevronRight,
  Clock,
  CheckCircle2,
} from 'lucide-react';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import {
  clearCredentials,
  selectCurrentUser,
} from '@/store/slices/authSlice';
import { useLogoutMutation } from '@/services/authApi';
import { useGetOrdersQuery } from '@/services/ordersApi';
import { baseApi } from '@/services/baseApi';
import { OrderStatusBadge } from '@/components/orders/OrderStatusBadge';
import { Card, CardBody, CardHeader } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { formatCurrency } from '@/utils/currency';

export const AccountPage: React.FC = () => {
  const user = useAppSelector(selectCurrentUser);
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const [logoutUser, { isLoading: isLoggingOut }] = useLogoutMutation();

  const { data: orders = [], isLoading: isLoadingOrders } = useGetOrdersQuery();

  const activeOrdersCount = orders.filter((o) =>
    ['pending', 'confirmed', 'processing'].includes(o.status)
  ).length;
  const completedOrdersCount = orders.filter((o) => o.status === 'completed').length;
  const recentOrders = orders.slice(0, 3);

  const handleLogout = async () => {
    try {
      await logoutUser().unwrap();
    } catch {
      // Clear local credentials on error
    } finally {
      dispatch(clearCredentials());
      dispatch(baseApi.util.resetApiState());
      navigate('/login');
    }
  };

  return (
    <div className="max-w-5xl mx-auto space-y-5 sm:space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 sm:gap-4 pb-4 border-b border-gray-200 dark:border-slate-800">
        <div className="min-w-0">
          <h1 className="text-xl sm:text-2xl font-bold text-gray-900 dark:text-slate-100 tracking-tight">
            Customer Account
          </h1>
          <p className="text-xs sm:text-sm text-gray-500 dark:text-slate-400 mt-1">
            Manage your personal profile, review recent purchases, and track active deliveries.
          </p>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={handleLogout}
          isLoading={isLoggingOut}
          className="text-rose-600 dark:text-rose-400 border-rose-200 dark:border-rose-900/60 hover:bg-rose-50 dark:hover:bg-rose-950/40 flex items-center justify-center gap-2 w-full sm:w-auto shrink-0"
        >
          <LogOut className="w-4 h-4 text-rose-500 shrink-0" />
          <span>Sign Out</span>
        </Button>
      </div>

      {/* Profile Overview & Stats */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-6 items-start">
        {/* Profile Card */}
        <Card className="md:col-span-1">
          <CardHeader className="py-3.5 sm:py-4">
            <h2 className="text-base sm:text-lg font-bold text-gray-900 dark:text-slate-100">Profile Details</h2>
          </CardHeader>
          <CardBody className="space-y-4">
            <div className="flex items-center gap-3.5 pb-1 min-w-0">
              <div className="w-12 h-12 sm:w-14 sm:h-14 shrink-0 rounded-full bg-brand-600 text-white font-bold text-lg sm:text-xl flex items-center justify-center shadow-sm">
                {user?.full_name ? user.full_name[0].toUpperCase() : 'U'}
              </div>
              <div className="min-w-0 flex-1">
                <p className="font-bold text-gray-900 dark:text-slate-100 text-base break-words leading-snug">
                  {user?.full_name || 'Valued Customer'}
                </p>
                <p className="text-xs text-gray-500 dark:text-slate-400 break-all mt-0.5">
                  {user?.email || 'No email provided'}
                </p>
              </div>
            </div>

            <div className="space-y-2.5 pt-3 border-t border-gray-100 dark:border-slate-800 text-sm">
              <div className="flex items-start gap-2.5 text-gray-600 dark:text-slate-400 min-w-0">
                <User className="w-4 h-4 text-gray-400 shrink-0 mt-0.5" />
                <div className="min-w-0 flex-1">
                  <span className="block text-[11px] uppercase tracking-wider text-gray-400 dark:text-slate-500 font-semibold">
                    Name
                  </span>
                  <span className="block font-medium text-gray-900 dark:text-slate-100 break-words">
                    {user?.full_name || 'N/A'}
                  </span>
                </div>
              </div>
              <div className="flex items-start gap-2.5 text-gray-600 dark:text-slate-400 min-w-0">
                <Mail className="w-4 h-4 text-gray-400 shrink-0 mt-0.5" />
                <div className="min-w-0 flex-1">
                  <span className="block text-[11px] uppercase tracking-wider text-gray-400 dark:text-slate-500 font-semibold">
                    Email
                  </span>
                  <span className="block font-medium text-gray-900 dark:text-slate-100 break-all">
                    {user?.email || 'N/A'}
                  </span>
                </div>
              </div>
              <div className="flex items-center gap-2 text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40 px-3 py-2 rounded-lg">
                <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <span className="text-xs font-semibold">Account Verified & Active</span>
              </div>
            </div>
          </CardBody>
        </Card>

        {/* Stats Grid */}
        <div className="md:col-span-2 grid grid-cols-3 gap-2.5 sm:gap-4">
          <Card>
            <CardBody className="p-3 sm:p-5 flex flex-col sm:flex-row items-center sm:items-center text-center sm:text-left gap-2 sm:gap-4">
              <div className="w-10 h-10 sm:w-12 sm:h-12 shrink-0 rounded-xl bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400 flex items-center justify-center">
                <Package className="w-5 h-5 sm:w-6 sm:h-6" />
              </div>
              <div className="min-w-0">
                <p className="text-[11px] sm:text-xs text-gray-500 dark:text-slate-400 font-medium leading-tight">
                  Total Orders
                </p>
                <p className="text-lg sm:text-2xl font-bold text-gray-900 dark:text-slate-100 mt-0.5">
                  {isLoadingOrders ? '—' : orders.length}
                </p>
              </div>
            </CardBody>
          </Card>

          <Card>
            <CardBody className="p-3 sm:p-5 flex flex-col sm:flex-row items-center sm:items-center text-center sm:text-left gap-2 sm:gap-4">
              <div className="w-10 h-10 sm:w-12 sm:h-12 shrink-0 rounded-xl bg-amber-50 dark:bg-amber-950/50 text-amber-600 dark:text-amber-400 flex items-center justify-center">
                <Clock className="w-5 h-5 sm:w-6 sm:h-6" />
              </div>
              <div className="min-w-0">
                <p className="text-[11px] sm:text-xs text-gray-500 dark:text-slate-400 font-medium leading-tight">
                  In Progress
                </p>
                <p className="text-lg sm:text-2xl font-bold text-gray-900 dark:text-slate-100 mt-0.5">
                  {isLoadingOrders ? '—' : activeOrdersCount}
                </p>
              </div>
            </CardBody>
          </Card>

          <Card>
            <CardBody className="p-3 sm:p-5 flex flex-col sm:flex-row items-center sm:items-center text-center sm:text-left gap-2 sm:gap-4">
              <div className="w-10 h-10 sm:w-12 sm:h-12 shrink-0 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
                <CheckCircle2 className="w-5 h-5 sm:w-6 sm:h-6" />
              </div>
              <div className="min-w-0">
                <p className="text-[11px] sm:text-xs text-gray-500 dark:text-slate-400 font-medium leading-tight">
                  Delivered
                </p>
                <p className="text-lg sm:text-2xl font-bold text-gray-900 dark:text-slate-100 mt-0.5">
                  {isLoadingOrders ? '—' : completedOrdersCount}
                </p>
              </div>
            </CardBody>
          </Card>

          {/* Quick Nav Shortcuts */}
          <div className="col-span-3 grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
            <Link
              to="/orders"
              className="p-3.5 sm:p-4 bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-800 rounded-xl hover:border-brand-500 dark:hover:border-brand-500 hover:shadow-sm transition-all flex items-center justify-between gap-3"
            >
              <div className="flex items-center gap-3 min-w-0 flex-1">
                <div className="w-10 h-10 rounded-lg bg-brand-50 dark:bg-brand-950/60 text-brand-600 dark:text-brand-400 flex items-center justify-center shrink-0">
                  <Package className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <h3 className="font-semibold text-gray-900 dark:text-slate-100 text-sm">View All Orders</h3>
                  <p className="text-xs text-gray-500 dark:text-slate-400">Track shipments & cancel orders</p>
                </div>
              </div>
              <ChevronRight className="w-5 h-5 text-gray-400 shrink-0" />
            </Link>

            <Link
              to="/products"
              className="p-3.5 sm:p-4 bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-800 rounded-xl hover:border-brand-500 dark:hover:border-brand-500 hover:shadow-sm transition-all flex items-center justify-between gap-3"
            >
              <div className="flex items-center gap-3 min-w-0 flex-1">
                <div className="w-10 h-10 rounded-lg bg-purple-50 dark:bg-purple-950/60 text-purple-600 dark:text-purple-400 flex items-center justify-center shrink-0">
                  <ShoppingBag className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <h3 className="font-semibold text-gray-900 dark:text-slate-100 text-sm">Explore Products</h3>
                  <p className="text-xs text-gray-500 dark:text-slate-400">Discover new arrivals & sales</p>
                </div>
              </div>
              <ChevronRight className="w-5 h-5 text-gray-400 shrink-0" />
            </Link>
          </div>
        </div>
      </div>

      {/* Recent Orders Section */}
      <Card>
        <CardHeader className="flex flex-wrap items-center justify-between gap-2">
          <div className="min-w-0">
            <h2 className="text-base sm:text-lg font-bold text-gray-900 dark:text-slate-100">Recent Purchases</h2>
            <p className="text-xs text-gray-500 dark:text-slate-400 mt-0.5">Your most recent shopping activity</p>
          </div>
          {orders.length > 0 && (
            <Link to="/orders" className="shrink-0">
              <Button variant="ghost" size="sm" className="text-brand-600 dark:text-brand-400 text-xs">
                View All ({orders.length}) &rarr;
              </Button>
            </Link>
          )}
        </CardHeader>
        <CardBody className="divide-y divide-gray-100 dark:divide-slate-800">
          {isLoadingOrders ? (
            <div className="py-8 text-center text-gray-400 dark:text-slate-500 text-sm">Loading activity...</div>
          ) : recentOrders.length === 0 ? (
            <div className="py-8 text-center text-gray-500 dark:text-slate-400 text-sm">
              No recent orders found.{' '}
              <Link to="/products" className="text-brand-600 dark:text-brand-400 underline font-medium">
                Start shopping
              </Link>
            </div>
          ) : (
            recentOrders.map((order) => (
              <div
                key={order.id}
                className="py-3.5 sm:py-4 first:pt-0 last:pb-0 flex items-center justify-between gap-3"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2 sm:gap-3">
                    <span className="font-semibold text-gray-900 dark:text-slate-100 text-sm break-all">
                      {order.order_number}
                    </span>
                    <OrderStatusBadge status={order.status} size="sm" />
                  </div>
                  <p className="text-xs text-gray-500 dark:text-slate-400 mt-1">
                    {new Date(order.created_at).toLocaleDateString()} &bull; {order.item_count}{' '}
                    {order.item_count === 1 ? 'item' : 'items'} &bull;{' '}
                    <span className="font-semibold text-gray-700 dark:text-slate-300">
                      {formatCurrency(order.total, order.currency)}
                    </span>
                  </p>
                </div>

                <Link to={`/orders/${order.id}`} className="shrink-0">
                  <Button variant="outline" size="sm" className="text-xs">
                    Details
                  </Button>
                </Link>
              </div>
            ))
          )}
        </CardBody>
      </Card>
    </div>
  );
};
