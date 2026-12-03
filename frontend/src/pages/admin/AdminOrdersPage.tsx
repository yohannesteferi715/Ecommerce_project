import React, { useState, useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  ShoppingBag,
  Search,
  Eye,
  RefreshCw,
  Clock,
  AlertCircle,
  Truck,
  CreditCard,
  ChevronLeft,
  ChevronRight,
  Download,
} from 'lucide-react';
import { useGetAdminOrdersQuery } from '@/services/adminApi';
import type { OrderStatus, PaymentStatus, FulfillmentStatus } from '@/types/orders';
import { formatCurrency } from '@/utils/currency';

const STATUS_CONFIG: Record<
  OrderStatus,
  { label: string; bg: string; text: string; dot: string }
> = {
  pending: {
    label: 'Pending',
    bg: 'bg-amber-50 dark:bg-amber-950/40',
    text: 'text-amber-700 dark:text-amber-400',
    dot: 'bg-amber-500',
  },
  confirmed: {
    label: 'Confirmed',
    bg: 'bg-blue-50 dark:bg-blue-950/40',
    text: 'text-blue-700 dark:text-blue-400',
    dot: 'bg-blue-500',
  },
  processing: {
    label: 'Processing',
    bg: 'bg-purple-50 dark:bg-purple-950/40',
    text: 'text-purple-700 dark:text-purple-400',
    dot: 'bg-purple-500',
  },
  completed: {
    label: 'Completed',
    bg: 'bg-emerald-50 dark:bg-emerald-950/40',
    text: 'text-emerald-700 dark:text-emerald-400',
    dot: 'bg-emerald-500',
  },
  cancelled: {
    label: 'Cancelled',
    bg: 'bg-red-50 dark:bg-red-950/40',
    text: 'text-red-700 dark:text-red-400',
    dot: 'bg-red-500',
  },
};

const PAYMENT_CONFIG: Record<PaymentStatus, { label: string; text: string }> = {
  paid: { label: 'Paid', text: 'text-emerald-600 dark:text-emerald-400' },
  unpaid: { label: 'Unpaid', text: 'text-neutral-500 dark:text-neutral-400' },
  pending: { label: 'Pending', text: 'text-amber-600 dark:text-amber-400' },
  failed: { label: 'Failed', text: 'text-red-600 dark:text-red-400' },
  refunded: { label: 'Refunded', text: 'text-purple-600 dark:text-purple-400' },
};

const FULFILLMENT_CONFIG: Record<FulfillmentStatus, { label: string; text: string }> = {
  unfulfilled: { label: 'Unfulfilled', text: 'text-neutral-500 dark:text-neutral-400' },
  processing: { label: 'Processing', text: 'text-amber-600 dark:text-amber-400' },
  shipped: { label: 'Shipped', text: 'text-cyan-600 dark:text-cyan-400' },
  delivered: { label: 'Delivered', text: 'text-emerald-600 dark:text-emerald-400' },
};

const ITEMS_PER_PAGE = 12;

export const AdminOrdersPage: React.FC = () => {
  const { data: orders = [], isLoading, error, refetch } = useGetAdminOrdersQuery();

  const [search, setSearch] = useState('');
  const [selectedStatus, setSelectedStatus] = useState<string>('all');
  const [selectedPayment, setSelectedPayment] = useState<string>('all');
  const [selectedFulfillment, setSelectedFulfillment] = useState<string>('all');
  const [currentPage, setCurrentPage] = useState(1);

  // Tab counts
  const statusCounts = useMemo(() => {
    const counts: Record<string, number> = { all: orders.length };
    orders.forEach((o) => {
      counts[o.status] = (counts[o.status] || 0) + 1;
    });
    return counts;
  }, [orders]);

  // Filtered orders
  const filteredOrders = useMemo(() => {
    return orders.filter((o) => {
      const searchLower = search.trim().toLowerCase();
      const matchesSearch =
        !searchLower ||
        o.order_number.toLowerCase().includes(searchLower) ||
        o.id.toLowerCase().includes(searchLower) ||
        Boolean(o.invoice_number && o.invoice_number.toLowerCase().includes(searchLower)) ||
        Boolean(
          o.items_summary &&
            o.items_summary.some((item) => item.product_name.toLowerCase().includes(searchLower))
        );

      const matchesStatus =
        selectedStatus === 'all' || o.status === selectedStatus;

      const matchesPayment =
        selectedPayment === 'all' || o.payment_status === selectedPayment;

      const matchesFulfillment =
        selectedFulfillment === 'all' || o.fulfillment_status === selectedFulfillment;

      return matchesSearch && matchesStatus && matchesPayment && matchesFulfillment;
    });
  }, [orders, search, selectedStatus, selectedPayment, selectedFulfillment]);

  // Pagination
  const totalPages = Math.ceil(filteredOrders.length / ITEMS_PER_PAGE) || 1;
  const paginatedOrders = useMemo(() => {
    const start = (currentPage - 1) * ITEMS_PER_PAGE;
    return filteredOrders.slice(start, start + ITEMS_PER_PAGE);
  }, [filteredOrders, currentPage]);

  const handleStatusChange = (status: string) => {
    setSelectedStatus(status);
    setCurrentPage(1);
  };

  const exportCSV = () => {
    const headers = ['Order Number', 'Date', 'Status', 'Payment Status', 'Fulfillment', 'Items', 'Total'];
    const rows = filteredOrders.map((o) => [
      o.order_number,
      o.created_at,
      o.status,
      o.payment_status,
      o.fulfillment_status,
      o.item_count,
      formatCurrency(o.total, o.currency),
    ]);
    const csvContent =
      'data:text/csv;charset=utf-8,' +
      [headers.join(','), ...rows.map((e) => e.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `orders_export_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-neutral-900 dark:text-neutral-100">
            Orders
          </h1>
          <p className="text-sm text-neutral-500 dark:text-neutral-400 mt-1">
            Monitor, inspect, fulfill, and update customer order lifecycle statuses.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={exportCSV}
            disabled={filteredOrders.length === 0}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-neutral-700 dark:text-neutral-300 hover:bg-neutral-50 dark:hover:bg-neutral-800 text-sm font-medium transition disabled:opacity-50"
            title="Export filtered orders to CSV"
          >
            <Download className="w-4 h-4" />
            Export CSV
          </button>
          <button
            onClick={() => refetch()}
            className="p-2 rounded-lg border border-neutral-300 dark:border-neutral-700 text-neutral-600 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition"
            title="Refresh orders"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Status Filter Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1 border-b border-neutral-200 dark:border-neutral-800">
        {[
          { key: 'all', label: 'All Orders' },
          { key: 'pending', label: 'Pending' },
          { key: 'confirmed', label: 'Confirmed' },
          { key: 'processing', label: 'Processing' },
          { key: 'completed', label: 'Completed' },
          { key: 'cancelled', label: 'Cancelled' },
        ].map((tab) => {
          const count = statusCounts[tab.key] || 0;
          const isActive = selectedStatus === tab.key;
          return (
            <button
              key={tab.key}
              onClick={() => handleStatusChange(tab.key)}
              className={`flex items-center gap-2 px-3.5 py-2 text-sm font-medium rounded-lg whitespace-nowrap transition ${
                isActive
                  ? 'bg-primary-50 dark:bg-primary-950/60 text-primary-700 dark:text-primary-300'
                  : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-100 hover:bg-neutral-100 dark:hover:bg-neutral-800/50'
              }`}
            >
              <span>{tab.label}</span>
              <span
                className={`text-xs px-2 py-0.5 rounded-full ${
                  isActive
                    ? 'bg-primary-200/80 dark:bg-primary-800/60 text-primary-900 dark:text-primary-100 font-semibold'
                    : 'bg-neutral-200/70 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-400'
                }`}
              >
                {count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Filter / Search Bar */}
      <div className="bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl p-4 shadow-sm flex flex-col md:flex-row items-stretch md:items-center gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setCurrentPage(1);
            }}
            placeholder="Search by order number (e.g. ORD-)..."
            className="w-full pl-9 pr-4 py-2 text-sm rounded-lg border border-neutral-300 dark:border-neutral-700 bg-transparent text-neutral-900 dark:text-neutral-100 placeholder-neutral-400 focus:outline-none focus:ring-2 focus:ring-primary-500"
          />
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <div className="flex items-center gap-1.5 text-xs text-neutral-500 dark:text-neutral-400">
            <CreditCard className="w-3.5 h-3.5" />
            <select
              value={selectedPayment}
              onChange={(e) => {
                setSelectedPayment(e.target.value);
                setCurrentPage(1);
              }}
              className="text-xs rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-neutral-800 dark:text-neutral-200 px-2.5 py-1.5 focus:outline-none focus:ring-2 focus:ring-primary-500"
            >
              <option value="all">Payment: All</option>
              <option value="paid">Paid</option>
              <option value="unpaid">Unpaid</option>
              <option value="pending">Pending</option>
              <option value="refunded">Refunded</option>
              <option value="failed">Failed</option>
            </select>
          </div>

          <div className="flex items-center gap-1.5 text-xs text-neutral-500 dark:text-neutral-400">
            <Truck className="w-3.5 h-3.5" />
            <select
              value={selectedFulfillment}
              onChange={(e) => {
                setSelectedFulfillment(e.target.value);
                setCurrentPage(1);
              }}
              className="text-xs rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-neutral-800 dark:text-neutral-200 px-2.5 py-1.5 focus:outline-none focus:ring-2 focus:ring-primary-500"
            >
              <option value="all">Fulfillment: All</option>
              <option value="unfulfilled">Unfulfilled</option>
              <option value="processing">Processing</option>
              <option value="shipped">Shipped</option>
              <option value="delivered">Delivered</option>
            </select>
          </div>
        </div>
      </div>

      {/* Orders Table */}
      <div className="bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl shadow-sm overflow-hidden">
        {isLoading ? (
          <div className="p-12 text-center">
            <RefreshCw className="w-8 h-8 animate-spin mx-auto text-primary-500 mb-2" />
            <p className="text-sm text-neutral-500 dark:text-neutral-400">Loading orders...</p>
          </div>
        ) : error ? (
          <div className="p-8 text-center text-red-600 dark:text-red-400">
            <AlertCircle className="w-8 h-8 mx-auto mb-2" />
            <p className="text-sm font-medium">Failed to load orders from the server.</p>
          </div>
        ) : filteredOrders.length === 0 ? (
          <div className="p-12 text-center">
            <ShoppingBag className="w-12 h-12 mx-auto text-neutral-300 dark:text-neutral-600 mb-3" />
            <h3 className="text-base font-semibold text-neutral-800 dark:text-neutral-200">
              No orders found
            </h3>
            <p className="text-sm text-neutral-500 dark:text-neutral-400 mt-1 max-w-sm mx-auto">
              {search || selectedStatus !== 'all' || selectedPayment !== 'all' || selectedFulfillment !== 'all'
                ? 'Try adjusting your filters or search query.'
                : 'Customer orders will show up here once placed on the storefront.'}
            </p>
          </div>
        ) : (
          <>
            {/* Mobile View: Touch-friendly Card List */}
            <div className="block md:hidden divide-y divide-neutral-200 dark:divide-neutral-800">
              {paginatedOrders.map((order) => {
                const statusInfo =
                  STATUS_CONFIG[order.status] || {
                    label: order.status,
                    bg: 'bg-neutral-100',
                    text: 'text-neutral-700',
                    dot: 'bg-neutral-400',
                  };

                const paymentInfo =
                  PAYMENT_CONFIG[order.payment_status] || {
                    label: order.payment_status,
                    text: 'text-neutral-500',
                  };

                const fulfillmentInfo =
                  FULFILLMENT_CONFIG[order.fulfillment_status] || {
                    label: order.fulfillment_status,
                    text: 'text-neutral-500',
                  };

                const dateFormatted = order.created_at
                  ? new Date(order.created_at).toLocaleDateString('en-US', {
                      month: 'short',
                      day: 'numeric',
                      year: 'numeric',
                      hour: '2-digit',
                      minute: '2-digit',
                    })
                  : '—';

                return (
                  <div
                    key={order.id}
                    className="p-4 space-y-3 hover:bg-neutral-50/50 dark:hover:bg-neutral-800/30 transition"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <Link
                        to={`/admin/orders/${order.id}`}
                        className="font-mono font-bold text-sm text-primary-600 dark:text-primary-400 hover:underline break-all min-w-0"
                      >
                        {order.order_number}
                      </Link>
                      <span
                        className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold shrink-0 ${statusInfo.bg} ${statusInfo.text}`}
                      >
                        <span className={`w-1.5 h-1.5 rounded-full ${statusInfo.dot}`} />
                        {statusInfo.label}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-neutral-500 dark:text-neutral-400">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <Clock className="w-3.5 h-3.5 text-neutral-400 shrink-0" />
                        <span>{dateFormatted}</span>
                      </div>
                      <span className="font-mono text-neutral-600 dark:text-neutral-300 shrink-0">
                        {order.item_count} {order.item_count === 1 ? 'item' : 'items'}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-neutral-100 dark:border-neutral-800/60">
                      <div className="space-y-0.5">
                        <span className="text-xs text-neutral-400">Total: </span>
                        <span className="font-bold text-sm text-neutral-900 dark:text-neutral-100 font-mono">
                          {formatCurrency(order.total, order.currency)}
                        </span>
                      </div>

                      <div className="flex items-center gap-2">
                        <span className={`text-xs font-medium ${paymentInfo.text}`}>
                          {paymentInfo.label}
                        </span>
                        <span className="text-neutral-300 dark:text-neutral-700">•</span>
                        <span className={`text-xs ${fulfillmentInfo.text}`}>
                          {fulfillmentInfo.label}
                        </span>
                      </div>
                    </div>

                    <div className="pt-1">
                      <Link
                        to={`/admin/orders/${order.id}`}
                        className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg bg-neutral-100 dark:bg-neutral-800 hover:bg-primary-50 dark:hover:bg-primary-950/40 text-neutral-700 dark:text-neutral-300 hover:text-primary-600 dark:hover:text-primary-400 transition"
                      >
                        <Eye className="w-4 h-4" />
                        View Order Details
                      </Link>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Desktop & Tablet Table */}
            <div className="hidden md:block overflow-x-auto custom-scrollbar">
              <table className="w-full min-w-[760px] text-left text-sm text-neutral-600 dark:text-neutral-300">
              <thead className="bg-neutral-50 dark:bg-neutral-800/50 text-xs font-semibold text-neutral-500 dark:text-neutral-400 uppercase tracking-wider border-b border-neutral-200 dark:border-neutral-800 whitespace-nowrap">
                <tr>
                  <th className="px-4 lg:px-6 py-3.5">Order</th>
                  <th className="px-4 lg:px-6 py-3.5">Date Placed</th>
                  <th className="px-4 lg:px-6 py-3.5 text-center">Items</th>
                  <th className="px-4 lg:px-6 py-3.5">Total</th>
                  <th className="px-4 lg:px-6 py-3.5 text-center">Status</th>
                  <th className="px-4 lg:px-6 py-3.5 text-center">Payment</th>
                  <th className="px-4 lg:px-6 py-3.5 text-center">Fulfillment</th>
                  <th className="px-4 lg:px-6 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-200 dark:divide-neutral-800">
                {paginatedOrders.map((order) => {
                  const statusInfo =
                    STATUS_CONFIG[order.status] || {
                      label: order.status,
                      bg: 'bg-neutral-100',
                      text: 'text-neutral-700',
                      dot: 'bg-neutral-400',
                    };

                  const paymentInfo =
                    PAYMENT_CONFIG[order.payment_status] || {
                      label: order.payment_status,
                      text: 'text-neutral-500',
                    };

                  const fulfillmentInfo =
                    FULFILLMENT_CONFIG[order.fulfillment_status] || {
                      label: order.fulfillment_status,
                      text: 'text-neutral-500',
                    };

                  const dateFormatted = order.created_at
                    ? new Date(order.created_at).toLocaleDateString('en-US', {
                        month: 'short',
                        day: 'numeric',
                        year: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                      })
                    : '—';

                  return (
                    <tr
                      key={order.id}
                      className="hover:bg-neutral-50/70 dark:hover:bg-neutral-800/40 transition"
                    >
                      <td className="px-4 lg:px-6 py-4 whitespace-nowrap">
                        <Link
                          to={`/admin/orders/${order.id}`}
                          className="font-mono font-semibold text-primary-600 dark:text-primary-400 hover:underline flex items-center gap-1.5"
                        >
                          {order.order_number}
                        </Link>
                      </td>
                      <td className="px-4 lg:px-6 py-4 text-xs text-neutral-500 dark:text-neutral-400 whitespace-nowrap">
                        <div className="flex items-center gap-1.5">
                          <Clock className="w-3.5 h-3.5 text-neutral-400 shrink-0" />
                          <span>{dateFormatted}</span>
                        </div>
                      </td>
                      <td className="px-4 lg:px-6 py-4 text-center font-mono text-xs whitespace-nowrap">
                        {order.item_count} {order.item_count === 1 ? 'item' : 'items'}
                      </td>
                      <td className="px-4 lg:px-6 py-4 font-semibold text-neutral-900 dark:text-neutral-100 whitespace-nowrap">
                        {formatCurrency(order.total, order.currency)}
                      </td>
                      <td className="px-4 lg:px-6 py-4 text-center whitespace-nowrap">
                        <span
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium ${statusInfo.bg} ${statusInfo.text}`}
                        >
                          <span className={`w-1.5 h-1.5 rounded-full ${statusInfo.dot}`} />
                          {statusInfo.label}
                        </span>
                      </td>
                      <td className="px-4 lg:px-6 py-4 text-center text-xs font-medium whitespace-nowrap">
                        <span className={paymentInfo.text}>{paymentInfo.label}</span>
                      </td>
                      <td className="px-4 lg:px-6 py-4 text-center text-xs font-medium whitespace-nowrap">
                        <span className={fulfillmentInfo.text}>{fulfillmentInfo.label}</span>
                      </td>
                      <td className="px-4 lg:px-6 py-4 text-right whitespace-nowrap">
                        <Link
                          to={`/admin/orders/${order.id}`}
                          className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium rounded-lg bg-neutral-100 dark:bg-neutral-800 hover:bg-primary-50 dark:hover:bg-primary-950/40 text-neutral-700 dark:text-neutral-300 hover:text-primary-600 dark:hover:text-primary-400 transition"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          Details
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}

        {/* Pagination controls */}
        {filteredOrders.length > ITEMS_PER_PAGE && (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 sm:px-6 py-3.5 border-t border-neutral-200 dark:border-neutral-800 bg-neutral-50/50 dark:bg-neutral-800/20 text-xs">
            <span className="text-neutral-500 dark:text-neutral-400">
              Showing {(currentPage - 1) * ITEMS_PER_PAGE + 1} to{' '}
              {Math.min(currentPage * ITEMS_PER_PAGE, filteredOrders.length)} of{' '}
              {filteredOrders.length} orders
            </span>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                disabled={currentPage === 1}
                className="p-1.5 rounded-md border border-neutral-300 dark:border-neutral-700 text-neutral-600 dark:text-neutral-400 disabled:opacity-40 hover:bg-white dark:hover:bg-neutral-800 transition"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="font-medium text-neutral-700 dark:text-neutral-300 px-2">
                Page {currentPage} of {totalPages}
              </span>
              <button
                onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                disabled={currentPage === totalPages}
                className="p-1.5 rounded-md border border-neutral-300 dark:border-neutral-700 text-neutral-600 dark:text-neutral-400 disabled:opacity-40 hover:bg-white dark:hover:bg-neutral-800 transition"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
