import React from 'react';
import { Link } from 'react-router-dom';
import {
  TrendingUp,
  Package,
  ShoppingCart,
  Users,
  ArrowRight,
  Clock,
  CheckCircle2,
  AlertCircle,
  Truck,
  PlusCircle,
} from 'lucide-react';
import { useGetAdminDashboardStatsQuery } from '@/services/adminApi';
import { formatCurrency } from '@/utils/currency';

export const AdminDashboardPage: React.FC = () => {
  const { data: stats, isLoading, error } = useGetAdminDashboardStatsQuery();

  if (isLoading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-8 w-64 max-w-full bg-slate-200 dark:bg-slate-800 rounded-xl" />
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-32 bg-slate-200 dark:bg-slate-800 rounded-2xl" />
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 h-72 bg-slate-200 dark:bg-slate-800 rounded-2xl" />
          <div className="h-72 bg-slate-200 dark:bg-slate-800 rounded-2xl" />
        </div>
      </div>
    );
  }

  if (error || !stats) {
    return (
      <div className="p-8 text-center bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 space-y-3">
        <AlertCircle className="w-10 h-10 text-rose-500 mx-auto" />
        <h3 className="text-lg font-bold">Failed to load admin analytics</h3>
        <p className="text-sm text-slate-500">Please verify your administrator session or backend connectivity.</p>
      </div>
    );
  }

  // Calculate highest revenue point for SVG scaling
  const maxRevenue = Math.max(...stats.salesTrend.map((d) => d.revenue), 100);

  return (
    <div className="space-y-8 pb-12">
      {/* Page Title & Quick Action Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">
            Dashboard Overview
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Real-time operations, customer orders, and catalog health.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            to="/admin/products/new"
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-semibold text-sm transition-all shadow-xs hover:shadow"
          >
            <PlusCircle className="w-4 h-4 shrink-0" /> Add Product
          </Link>
          <Link
            to="/admin/orders"
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 font-semibold text-sm transition-all"
          >
            <ShoppingCart className="w-4 h-4 shrink-0" /> Manage Orders
          </Link>
        </div>
      </div>

      {/* KPI Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 sm:gap-5">
        {/* Total Revenue */}
        <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-2xs hover:shadow-xs transition-shadow">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
              Total Revenue
            </span>
            <div className="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
              <TrendingUp className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-3 min-w-0">
            <span className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight break-words">
              {formatCurrency(stats.totalRevenue, 'ETB')}
            </span>
            <p className="text-xs text-emerald-600 dark:text-emerald-400 font-medium mt-1 flex items-center gap-1">
              <span>●</span> Derived from verified customer checkouts
            </p>
          </div>
        </div>

        {/* Total Orders */}
        <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-2xs hover:shadow-xs transition-shadow">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
              Customer Orders
            </span>
            <div className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
              <ShoppingCart className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-3">
            <span className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">
              {stats.totalOrders}
            </span>
            <div className="flex flex-wrap items-center gap-2 mt-1 text-xs">
              <span className="px-1.5 py-0.5 rounded-md bg-amber-50 dark:bg-amber-950 text-amber-600 dark:text-amber-400 font-semibold">
                {stats.ordersByStatus.pending} Pending
              </span>
              <span className="text-slate-400">
                {stats.ordersByStatus.completed} Completed
              </span>
            </div>
          </div>
        </div>

        {/* Total Products */}
        <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-2xs hover:shadow-xs transition-shadow">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
              Catalog Items
            </span>
            <div className="w-10 h-10 rounded-xl bg-purple-50 dark:bg-purple-950/40 text-purple-600 dark:text-purple-400 flex items-center justify-center shrink-0">
              <Package className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-3">
            <span className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">
              {stats.totalProducts}
            </span>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Across <span className="font-semibold text-slate-800 dark:text-slate-200">{stats.totalCategories}</span> top categories
            </p>
          </div>
        </div>

        {/* Registered Customers */}
        <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-2xs hover:shadow-xs transition-shadow">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
              Registered Users
            </span>
            <div className="w-10 h-10 rounded-xl bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
              <Users className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-3">
            <span className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">
              {stats.totalUsers}
            </span>
            <p className="text-xs text-purple-600 dark:text-purple-400 font-medium mt-1">
              {stats.pendingReviewsCount > 0 ? `${stats.pendingReviewsCount} reviews pending moderation` : 'All reviews moderated'}
            </p>
          </div>
        </div>
      </div>

      {/* Analytics Charts Section */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* 7-Day Revenue & Orders Trend Chart */}
        <div className="lg:col-span-2 p-4 sm:p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-2xs space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                Revenue & Sales Trend
              </h2>
              <p className="text-xs text-slate-400">Daily revenue performance</p>
            </div>
            <div className="flex flex-wrap items-center gap-3 sm:gap-4 text-xs font-semibold">
              <span className="flex items-center gap-1.5 text-brand-600 dark:text-brand-400">
                <span className="w-3 h-3 rounded-full bg-brand-600 inline-block shrink-0" /> Revenue (ETB)
              </span>
              <span className="flex items-center gap-1.5 text-slate-400">
                <span className="w-3 h-3 rounded-full bg-slate-300 dark:bg-slate-600 inline-block shrink-0" /> Orders
              </span>
            </div>
          </div>

          {/* SVG Area Chart */}
          <div className="h-60 w-full pt-4 overflow-hidden">
            <svg viewBox="0 0 700 200" className="w-full h-[180px]" preserveAspectRatio="xMidYMid meet">
              <defs>
                <linearGradient id="revenueGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#6366f1" stopOpacity="0.35" />
                  <stop offset="100%" stopColor="#6366f1" stopOpacity="0.0" />
                </linearGradient>
              </defs>

              {/* Grid Lines */}
              <line x1="0" y1="40" x2="700" y2="40" stroke="#94a3b8" strokeDasharray="3 3" strokeOpacity="0.2" />
              <line x1="0" y1="100" x2="700" y2="100" stroke="#94a3b8" strokeDasharray="3 3" strokeOpacity="0.2" />
              <line x1="0" y1="160" x2="700" y2="160" stroke="#94a3b8" strokeDasharray="3 3" strokeOpacity="0.2" />

              {/* Area & Polyline */}
              {stats.salesTrend.length > 0 && (
                <>
                  <polygon
                    points={`0,180 ${stats.salesTrend
                      .map((pt, i) => {
                        const x = (i / (stats.salesTrend.length - 1 || 1)) * 700;
                        const y = 180 - (pt.revenue / maxRevenue) * 140;
                        return `${x},${y}`;
                      })
                      .join(' ')} 700,180`}
                    fill="url(#revenueGrad)"
                  />
                  <polyline
                    points={stats.salesTrend
                      .map((pt, i) => {
                        const x = (i / (stats.salesTrend.length - 1 || 1)) * 700;
                        const y = 180 - (pt.revenue / maxRevenue) * 140;
                        return `${x},${y}`;
                      })
                      .join(' ')}
                    fill="none"
                    stroke="#4f46e5"
                    strokeWidth="3.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  {stats.salesTrend.map((pt, i) => {
                    const x = (i / (stats.salesTrend.length - 1 || 1)) * 700;
                    const y = 180 - (pt.revenue / maxRevenue) * 140;
                    return (
                      <g key={pt.date} className="cursor-pointer group">
                        <circle cx={x} cy={y} r="5" fill="#4f46e5" stroke="#ffffff" strokeWidth="2.5" />
                      </g>
                    );
                  })}
                </>
              )}
            </svg>

            {/* X-Axis Labels */}
            <div className="flex justify-between gap-1 text-[11px] font-medium text-slate-400 mt-2 overflow-x-auto">
              {stats.salesTrend.map((pt) => (
                <span key={pt.date} className="truncate min-w-0 max-w-[60px] text-center">
                  {pt.label.split(',')[0]}
                </span>
              ))}
            </div>
          </div>
        </div>

        {/* Order Status Distribution */}
        <div className="p-4 sm:p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-2xs space-y-4">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              Order Fulfillment Breakdown
            </h2>
            <p className="text-xs text-slate-400">Order lifecycle distribution</p>
          </div>

          <div className="space-y-3 pt-2">
            <div>
              <div className="flex flex-wrap justify-between gap-2 text-xs font-semibold mb-1">
                <span className="text-amber-600 flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 shrink-0" /> Pending
                </span>
                <span>{stats.ordersByStatus.pending} orders</span>
              </div>
              <div className="w-full h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                <div
                  className="h-full bg-amber-500 rounded-full transition-all"
                  style={{ width: `${stats.totalOrders ? (stats.ordersByStatus.pending / stats.totalOrders) * 100 : 0}%` }}
                />
              </div>
            </div>

            <div>
              <div className="flex flex-wrap justify-between gap-2 text-xs font-semibold mb-1">
                <span className="text-blue-600 flex items-center gap-1.5">
                  <Truck className="w-3.5 h-3.5 shrink-0" /> Processing / Confirmed
                </span>
                <span>{stats.ordersByStatus.confirmed + stats.ordersByStatus.processing} orders</span>
              </div>
              <div className="w-full h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                <div
                  className="h-full bg-blue-500 rounded-full transition-all"
                  style={{
                    width: `${stats.totalOrders ? ((stats.ordersByStatus.confirmed + stats.ordersByStatus.processing) / stats.totalOrders) * 100 : 0}%`,
                  }}
                />
              </div>
            </div>

            <div>
              <div className="flex flex-wrap justify-between gap-2 text-xs font-semibold mb-1">
                <span className="text-emerald-600 flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" /> Completed
                </span>
                <span>{stats.ordersByStatus.completed} orders</span>
              </div>
              <div className="w-full h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                <div
                  className="h-full bg-emerald-500 rounded-full transition-all"
                  style={{ width: `${stats.totalOrders ? (stats.ordersByStatus.completed / stats.totalOrders) * 100 : 0}%` }}
                />
              </div>
            </div>

            <div>
              <div className="flex flex-wrap justify-between gap-2 text-xs font-semibold mb-1">
                <span className="text-rose-600 flex items-center gap-1.5">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" /> Cancelled
                </span>
                <span>{stats.ordersByStatus.cancelled} orders</span>
              </div>
              <div className="w-full h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                <div
                  className="h-full bg-rose-500 rounded-full transition-all"
                  style={{ width: `${stats.totalOrders ? (stats.ordersByStatus.cancelled / stats.totalOrders) * 100 : 0}%` }}
                />
              </div>
            </div>
          </div>

          <div className="pt-4 border-t border-slate-100 dark:border-slate-800 text-center">
            <Link
              to="/admin/orders"
              className="text-xs font-semibold text-brand-600 hover:text-brand-700 dark:text-brand-400 inline-flex items-center gap-1"
            >
              View Full Orders Management <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      </div>

      {/* Recent Orders Section */}
      <div className="p-4 sm:p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-2xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              Recent Customer Orders
            </h2>
            <p className="text-xs text-slate-400">Latest customer purchases across regions</p>
          </div>
          <Link
            to="/admin/orders"
            className="text-xs font-semibold text-brand-600 hover:text-brand-700 dark:text-brand-400 inline-flex items-center gap-1 shrink-0"
          >
            All Orders ({stats.totalOrders}) <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        {stats.recentOrders.length === 0 ? (
          <div className="p-8 text-center text-slate-400 text-sm">
            No customer orders placed yet.
          </div>
        ) : (
          <>
            {/* Mobile View: Touch-friendly Card List */}
            <div className="block sm:hidden space-y-3">
              {stats.recentOrders.map((order) => (
                <div
                  key={order.id}
                  className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/40 space-y-2.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-bold text-sm text-slate-900 dark:text-white font-mono break-all min-w-0">
                      {order.order_number}
                    </span>
                    <span
                      className={`text-[11px] px-2 py-0.5 rounded-full font-semibold capitalize shrink-0 ${
                        order.status === 'completed'
                          ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-400'
                          : order.status === 'cancelled'
                          ? 'bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-400'
                          : 'bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-400'
                      }`}
                    >
                      {order.status}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                    <span>{new Date(order.created_at).toLocaleDateString()}</span>
                    <span className="font-bold text-sm text-slate-900 dark:text-white">
                      {formatCurrency(order.total, order.currency)}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200/60 dark:border-slate-700/60 text-xs">
                    <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                      <span
                        className={`text-[10px] px-2 py-0.5 rounded-full font-semibold capitalize ${
                          order.payment_status === 'paid'
                            ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-400'
                            : 'bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-400'
                        }`}
                      >
                        {order.payment_status}
                      </span>
                      <span className="text-[10px] text-slate-500 capitalize">
                        • {order.fulfillment_status}
                      </span>
                    </div>

                    <Link
                      to={`/admin/orders/${order.id}`}
                      className="text-xs font-semibold text-brand-600 hover:text-brand-800 dark:text-brand-400 inline-flex items-center gap-1 shrink-0"
                    >
                      Details &rarr;
                    </Link>
                  </div>
                </div>
              ))}
            </div>

            {/* Desktop & Tablet View: Clean Full Table */}
            <div className="hidden sm:block overflow-x-auto custom-scrollbar">
              <table className="w-full min-w-[680px] text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-100 dark:border-slate-800 text-[11px] font-bold text-slate-400 uppercase tracking-wider whitespace-nowrap">
                    <th className="py-3 px-4">Order Number</th>
                    <th className="py-3 px-4">Date</th>
                    <th className="py-3 px-4">Total</th>
                    <th className="py-3 px-4">Payment</th>
                    <th className="py-3 px-4">Fulfillment</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-medium">
                  {stats.recentOrders.map((order) => (
                    <tr key={order.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors">
                      <td className="py-3.5 px-4 font-bold text-slate-900 dark:text-white font-mono whitespace-nowrap">
                        {order.order_number}
                      </td>
                      <td className="py-3.5 px-4 text-xs text-slate-500 whitespace-nowrap">
                        {new Date(order.created_at).toLocaleDateString()}
                      </td>
                      <td className="py-3.5 px-4 font-semibold text-slate-900 dark:text-white whitespace-nowrap">
                        {formatCurrency(order.total, order.currency)}
                      </td>
                      <td className="py-3.5 px-4">
                        <span
                          className={`text-xs px-2.5 py-0.5 rounded-full font-semibold capitalize ${
                            order.payment_status === 'paid'
                              ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-400'
                              : 'bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-400'
                          }`}
                        >
                          {order.payment_status}
                        </span>
                      </td>
                      <td className="py-3.5 px-4">
                        <span className="text-xs text-slate-600 dark:text-slate-300 capitalize">
                          {order.fulfillment_status}
                        </span>
                      </td>
                      <td className="py-3.5 px-4">
                        <span
                          className={`text-xs px-2.5 py-0.5 rounded-full font-semibold capitalize ${
                            order.status === 'completed'
                              ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-400'
                              : order.status === 'cancelled'
                              ? 'bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-400'
                              : 'bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-400'
                          }`}
                        >
                          {order.status}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <Link
                          to={`/admin/orders/${order.id}`}
                          className="text-xs font-semibold text-brand-600 hover:text-brand-800 dark:text-brand-400 hover:underline"
                        >
                          Details &rarr;
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>
    </div>
  );
};
