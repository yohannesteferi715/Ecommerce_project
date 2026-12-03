import React, { useState, useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  Package,
  ChevronRight,
  ShoppingBag,
  RefreshCw,
  Search,
  Calendar,
  ArrowUpDown,
  Archive,
  RotateCcw,
  FileText,
  XCircle,
  Copy,
  Check,
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Undo2,
  X,
} from 'lucide-react';
import {
  useGetOrdersQuery,
  useGetOrderSummaryQuery,
  useCancelOrderMutation,
  useArchiveOrderMutation,
  useRestoreOrderMutation,
  useReorderMutation,
  useRequestReturnMutation,
} from '@/services/ordersApi';
import {
  OrderStatusBadge,
  PaymentStatusBadge,
  FulfillmentStatusBadge,
} from '@/components/orders/OrderStatusBadge';
import { Card, CardBody } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import { Alert } from '@/components/ui/Alert';
import { formatCurrency } from '@/utils/currency';
import type {
  OrderFilterParams,
  OrderSummaryItem,
  ReorderResult,
} from '@/types/orders';

type FilterTab =
  | 'all'
  | 'active'
  | 'in_transit'
  | 'delivered'
  | 'cancelled'
  | 'returned'
  | 'archived';

export const OrderHistoryPage: React.FC = () => {

  // Active Tab state
  const [activeTab, setActiveTab] = useState<FilterTab>('all');

  // Filter & Search states
  const [searchQuery, setSearchQuery] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [sortBy, setSortBy] = useState<'newest' | 'oldest' | 'total_desc' | 'total_asc'>('newest');

  // Modals state
  const [orderToCancel, setOrderToCancel] = useState<OrderSummaryItem | null>(null);
  const [cancelReason, setCancelReason] = useState('');
  const [orderToArchive, setOrderToArchive] = useState<OrderSummaryItem | null>(null);
  const [orderToRestore, setOrderToRestore] = useState<OrderSummaryItem | null>(null);
  const [orderToReturn, setOrderToReturn] = useState<OrderSummaryItem | null>(null);
  const [returnReason, setReturnReason] = useState<string>('defective');
  const [returnDetails, setReturnDetails] = useState('');

  // Toast / feedback message state
  const [toastMessage, setToastMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [reorderResult, setReorderResult] = useState<ReorderResult | null>(null);
  const [copiedOrderId, setCopiedOrderId] = useState<string | null>(null);

  // Queries & Mutations
  const queryParams: OrderFilterParams = useMemo(() => {
    const p: OrderFilterParams = {
      sort: sortBy,
      search: searchQuery.trim() || undefined,
      start_date: startDate || undefined,
      end_date: endDate || undefined,
    };

    if (activeTab === 'archived') {
      p.archived = 'true';
    } else {
      p.archived = 'false';
      if (activeTab === 'active') {
        p.status = 'active';
      } else if (activeTab === 'in_transit') {
        p.status = 'in_transit';
      } else if (activeTab === 'delivered') {
        p.status = 'delivered';
      } else if (activeTab === 'cancelled') {
        p.status = 'cancelled';
      } else if (activeTab === 'returned') {
        p.status = 'returned';
      }
    }

    return p;
  }, [activeTab, searchQuery, startDate, endDate, sortBy]);

  const {
    data: orders = [],
    isLoading,
    isFetching,
    isError,
    refetch,
  } = useGetOrdersQuery(queryParams);

  const { data: summaryStats, refetch: refetchStats } = useGetOrderSummaryQuery();

  const [cancelOrder, { isLoading: isCancelling }] = useCancelOrderMutation();
  const [archiveOrder, { isLoading: isArchiving }] = useArchiveOrderMutation();
  const [restoreOrder, { isLoading: isRestoring }] = useRestoreOrderMutation();
  const [reorder, { isLoading: isReordering }] = useReorderMutation();
  const [requestReturn, { isLoading: isSubmittingReturn }] = useRequestReturnMutation();

  const showToast = (text: string, type: 'success' | 'error' = 'success') => {
    setToastMessage({ text, type });
    setTimeout(() => setToastMessage(null), 5000);
  };

  const handleCopyOrderNumber = (e: React.MouseEvent, orderNumber: string) => {
    e.preventDefault();
    e.stopPropagation();
    navigator.clipboard.writeText(orderNumber);
    setCopiedOrderId(orderNumber);
    setTimeout(() => setCopiedOrderId(null), 2000);
  };

  // Actions
  const handleConfirmCancel = async () => {
    if (!orderToCancel) return;
    try {
      await cancelOrder({
        orderId: orderToCancel.id,
        reason: cancelReason.trim() || undefined,
      }).unwrap();
      showToast(`Order ${orderToCancel.order_number} was successfully cancelled.`);
      setOrderToCancel(null);
      setCancelReason('');
      refetch();
      refetchStats();
    } catch (err: any) {
      showToast(err?.data?.detail || 'Failed to cancel order. Please try again.', 'error');
    }
  };

  const handleConfirmArchive = async () => {
    if (!orderToArchive) return;
    try {
      await archiveOrder(orderToArchive.id).unwrap();
      showToast(`Order ${orderToArchive.order_number} moved to Archived Orders.`);
      setOrderToArchive(null);
      refetch();
      refetchStats();
    } catch (err: any) {
      showToast(err?.data?.detail || 'Failed to archive order.', 'error');
    }
  };

  const handleConfirmRestore = async () => {
    if (!orderToRestore) return;
    try {
      await restoreOrder(orderToRestore.id).unwrap();
      showToast(`Order ${orderToRestore.order_number} restored to active history.`);
      setOrderToRestore(null);
      refetch();
      refetchStats();
    } catch (err: any) {
      showToast(err?.data?.detail || 'Failed to restore order.', 'error');
    }
  };

  const handleReorder = async (orderId: string) => {
    try {
      const res = await reorder(orderId).unwrap();
      setReorderResult(res);
      showToast(res.message, res.added_items.length > 0 ? 'success' : 'error');
    } catch (err: any) {
      showToast(err?.data?.detail || 'Failed to reorder items.', 'error');
    }
  };

  const handleConfirmReturn = async () => {
    if (!orderToReturn) return;
    try {
      await requestReturn({
        orderId: orderToReturn.id,
        reason: returnReason,
        details: returnDetails.trim() || undefined,
      }).unwrap();
      showToast(`Return request submitted for order ${orderToReturn.order_number}.`);
      setOrderToReturn(null);
      setReturnReason('defective');
      setReturnDetails('');
      refetch();
      refetchStats();
    } catch (err: any) {
      showToast(err?.data?.detail || 'Failed to submit return request.', 'error');
    }
  };

  const handleDownloadInvoice = (orderId: string, orderNumber: string) => {
    const token = localStorage.getItem('access_token');
    const invoiceUrl = `/api/orders/${orderId}/invoice/`;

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
        a.download = `invoice_${orderNumber}.pdf`;
        document.body.appendChild(a);
        a.click();
        window.URL.revokeObjectURL(url);
        document.body.removeChild(a);
        showToast(`Invoice for ${orderNumber} downloaded successfully.`);
      })
      .catch(() => {
        showToast('Failed to download invoice PDF. Please try again.', 'error');
      });
  };

  // Quick Date presets
  const applyDatePreset = (preset: '30d' | '90d' | 'year' | 'all') => {
    if (preset === 'all') {
      setStartDate('');
      setEndDate('');
      return;
    }
    const end = new Date();
    const start = new Date();
    if (preset === '30d') {
      start.setDate(end.getDate() - 30);
    } else if (preset === '90d') {
      start.setDate(end.getDate() - 90);
    } else if (preset === 'year') {
      start.setFullYear(end.getFullYear(), 0, 1);
    }
    setStartDate(start.toISOString().split('T')[0]);
    setEndDate(end.toISOString().split('T')[0]);
  };

  const tabs: { id: FilterTab; label: string; count?: number; icon?: React.ReactNode }[] = [
    { id: 'all', label: 'All Orders', count: summaryStats?.total_orders },
    { id: 'active', label: 'Active', count: (summaryStats?.pending_orders || 0) },
    { id: 'in_transit', label: 'In Transit', count: summaryStats?.in_transit_orders },
    { id: 'delivered', label: 'Delivered', count: summaryStats?.delivered_orders },
    { id: 'cancelled', label: 'Cancelled', count: summaryStats?.cancelled_orders },
    { id: 'returned', label: 'Returns & Refunds' },
    {
      id: 'archived',
      label: 'Archived Orders',
      count: summaryStats?.archived_orders,
      icon: <Archive className="w-3.5 h-3.5" />,
    },
  ];

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      {/* Toast Notification */}
      {toastMessage && (
        <div
          className={`p-3.5 sm:p-4 rounded-xl shadow-lg border flex items-center justify-between gap-2 transition-all ${
            toastMessage.type === 'success'
              ? 'bg-emerald-50 text-emerald-900 border-emerald-200'
              : 'bg-rose-50 text-rose-900 border-rose-200'
          }`}
        >
          <div className="flex items-center gap-2.5 min-w-0 flex-1">
            {toastMessage.type === 'success' ? (
              <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
            ) : (
              <AlertCircle className="w-5 h-5 text-rose-600 shrink-0" />
            )}
            <span className="text-sm font-medium break-words">{toastMessage.text}</span>
          </div>
          <button
            onClick={() => setToastMessage(null)}
            className="text-slate-400 hover:text-slate-600 shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Reorder feedback banner */}
      {reorderResult && (
        <div className="p-4 bg-brand-50 border border-brand-200 rounded-2xl space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h4 className="text-sm font-bold text-brand-900 flex items-center gap-2">
              <ShoppingBag className="w-4 h-4 text-brand-600" />
              Reorder Updated Your Cart ({reorderResult.cart_item_count} items total)
            </h4>
            <Link to="/cart">
              <Button size="sm" variant="primary" className="rounded-xl flex items-center gap-1.5 text-xs">
                <span>View Cart & Checkout</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Button>
            </Link>
          </div>
          {reorderResult.unavailable_items.length > 0 && (
            <div className="text-xs text-amber-800 bg-amber-50 p-2.5 rounded-xl border border-amber-200 space-y-1">
              <p className="font-semibold">Some items could not be reordered:</p>
              <ul className="list-disc list-inside">
                {reorderResult.unavailable_items.map((it, idx) => (
                  <li key={idx}>
                    {it.product_name}: {it.reason}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}

      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-slate-100 tracking-tight flex items-center gap-2.5">
            <Package className="w-7 h-7 text-brand-600" />
            Order History & Purchases
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Track deliveries, download PDF tax invoices, reorder past favorites, and manage your orders.
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <Link to="/products">
            <Button variant="outline" size="sm" className="flex items-center gap-2 rounded-xl">
              <ShoppingBag className="w-4 h-4 text-slate-600" />
              <span>Continue Shopping</span>
            </Button>
          </Link>
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              refetch();
              refetchStats();
            }}
            disabled={isFetching}
            className="rounded-xl px-2.5"
            title="Refresh order history"
          >
            <RefreshCw className={`w-4 h-4 ${isFetching ? 'animate-spin text-brand-600' : 'text-slate-500'}`} />
          </Button>
        </div>
      </div>

      {/* Summary Statistics Cards */}
      {summaryStats && (
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
          <div className="p-4 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xs space-y-1">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Total Orders
            </span>
            <div className="text-2xl font-black text-slate-900 dark:text-slate-100">
              {summaryStats.total_orders}
            </div>
          </div>

          <div className="p-4 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xs space-y-1">
            <span className="text-[11px] font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400">
              Pending
            </span>
            <div className="text-2xl font-black text-amber-600 dark:text-amber-400">
              {summaryStats.pending_orders}
            </div>
          </div>

          <div className="p-4 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xs space-y-1">
            <span className="text-[11px] font-bold uppercase tracking-wider text-sky-600 dark:text-sky-400">
              In Transit
            </span>
            <div className="text-2xl font-black text-sky-600 dark:text-sky-400">
              {summaryStats.in_transit_orders}
            </div>
          </div>

          <div className="p-4 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xs space-y-1">
            <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
              Delivered
            </span>
            <div className="text-2xl font-black text-emerald-600 dark:text-emerald-400">
              {summaryStats.delivered_orders}
            </div>
          </div>

          <div className="p-4 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xs space-y-1 col-span-2 sm:col-span-1">
            <span className="text-[11px] font-bold uppercase tracking-wider text-rose-600 dark:text-rose-400">
              Cancelled
            </span>
            <div className="text-2xl font-black text-rose-600 dark:text-rose-400">
              {summaryStats.cancelled_orders}
            </div>
          </div>
        </div>
      )}

      {/* Tabs Navigation */}
      <div className="flex border-b border-slate-200 dark:border-slate-800 overflow-x-auto scrollbar-none gap-2">
        {tabs.map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`py-3 px-3.5 text-xs sm:text-sm font-semibold border-b-2 whitespace-nowrap transition-colors flex items-center gap-2 ${
                isActive
                  ? 'border-brand-600 text-brand-600 dark:text-brand-400'
                  : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
              }`}
            >
              {tab.icon}
              <span>{tab.label}</span>
              {tab.count !== undefined && (
                <span
                  className={`text-[11px] px-2 py-0.5 rounded-full ${
                    isActive
                      ? 'bg-brand-100 text-brand-700 dark:bg-brand-950/60 dark:text-brand-300'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {tab.count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Search & Filters Controls Card */}
      <div className="p-4 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xs space-y-3">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-center">
          {/* Search Input */}
          <div className="md:col-span-5 relative">
            <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by Order # or item name..."
              className="w-full pl-10 pr-4 py-2 rounded-xl text-sm border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-brand-500"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          {/* Date Range Inputs */}
          <div className="md:col-span-4 grid grid-cols-1 sm:grid-cols-[1fr_auto_1fr] items-center gap-2">
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              title="Start Date"
              className="w-full min-w-0 px-2.5 py-2 rounded-xl text-xs sm:text-sm border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 [color-scheme:light] dark:[color-scheme:dark] focus:outline-none focus:ring-2 focus:ring-brand-500"
            />
            <span className="text-xs text-slate-400 text-center hidden sm:inline">to</span>
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              title="End Date"
              className="w-full min-w-0 px-2.5 py-2 rounded-xl text-xs sm:text-sm border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 [color-scheme:light] dark:[color-scheme:dark] focus:outline-none focus:ring-2 focus:ring-brand-500"
            />
          </div>

          {/* Sort Dropdown */}
          <div className="md:col-span-3 flex items-center gap-2">
            <ArrowUpDown className="w-4 h-4 text-slate-400 shrink-0" />
            <select
              value={sortBy}
              onChange={(e: any) => setSortBy(e.target.value)}
              className="w-full px-3 py-2 rounded-xl text-sm border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-brand-500"
            >
              <option value="newest">Newest First</option>
              <option value="oldest">Oldest First</option>
              <option value="total_desc">Amount: High to Low</option>
              <option value="total_asc">Amount: Low to High</option>
            </select>
          </div>
        </div>

        {/* Date Presets Row */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-slate-100 dark:border-slate-800 text-xs">
          <div className="flex flex-wrap items-center gap-1.5 text-slate-500">
            <Calendar className="w-3.5 h-3.5" />
            <span>Date Presets:</span>
            <button
              onClick={() => applyDatePreset('30d')}
              className="px-2 py-0.5 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 font-medium"
            >
              Last 30 Days
            </button>
            <span>·</span>
            <button
              onClick={() => applyDatePreset('90d')}
              className="px-2 py-0.5 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 font-medium"
            >
              Last 3 Months
            </button>
            <span>·</span>
            <button
              onClick={() => applyDatePreset('year')}
              className="px-2 py-0.5 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 font-medium"
            >
              This Year
            </button>
            <span>·</span>
            <button
              onClick={() => applyDatePreset('all')}
              className="px-2 py-0.5 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 font-medium"
            >
              All Time
            </button>
          </div>

          {(searchQuery || startDate || endDate) && (
            <button
              onClick={() => {
                setSearchQuery('');
                setStartDate('');
                setEndDate('');
              }}
              className="text-xs text-rose-600 hover:underline font-medium"
            >
              Clear Filters
            </button>
          )}
        </div>
      </div>

      {/* Error View */}
      {isError && (
        <Alert type="error" title="Failed to load orders">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span>There was a problem retrieving your orders. Please check your connection.</span>
            <Button variant="outline" size="sm" onClick={() => refetch()} className="sm:ml-4">
              <RefreshCw className="w-3.5 h-3.5 mr-1" />
              Retry
            </Button>
          </div>
        </Alert>
      )}

      {/* Loading View */}
      {isLoading ? (
        <div className="py-20 flex flex-col items-center justify-center space-y-4">
          <LoadingSpinner size="lg" />
          <p className="text-sm text-slate-500">Loading your orders...</p>
        </div>
      ) : orders.length === 0 ? (
        /* Empty State */
        <Card>
          <CardBody className="py-16 text-center space-y-4">
            <div className="w-16 h-16 rounded-full bg-brand-50 text-brand-600 flex items-center justify-center mx-auto">
              {activeTab === 'archived' ? (
                <Archive className="w-8 h-8 text-slate-400" />
              ) : (
                <Package className="w-8 h-8" />
              )}
            </div>
            <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100">
              {activeTab === 'archived' ? 'No Archived Orders' : 'No Orders Found'}
            </h3>
            <p className="text-sm text-slate-500 max-w-sm mx-auto">
              {activeTab === 'archived'
                ? "You haven't archived any orders yet. You can archive past completed or cancelled orders from the active history."
                : searchQuery || startDate || endDate || activeTab !== 'all'
                ? 'No orders match your active search and filter criteria. Try adjusting your filters.'
                : "You haven't placed any orders yet. Explore our curated collections to get started!"}
            </p>
            <div className="pt-2">
              <Link to="/products">
                <Button variant="primary" className="rounded-xl">Start Shopping</Button>
              </Link>
            </div>
          </CardBody>
        </Card>
      ) : (
        /* Orders List */
        <div className="space-y-4">
          {orders.map((order) => {
            const isCancellable = order.is_cancellable;
            const isDelivered =
              order.fulfillment_status === 'delivered' || order.status === 'completed';
            const isCancelled = order.status === 'cancelled';
            const isArchived = order.is_archived;

            return (
              <Card
                key={order.id}
                className="overflow-hidden hover:shadow-md transition-all border-slate-200 dark:border-slate-800"
              >
                <CardBody className="p-4 sm:p-5 space-y-4">
                  {/* Top Bar: Order Number, Date, Badges */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
                    <div className="space-y-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <Link
                          to={`/orders/${order.id}`}
                          className="font-bold text-slate-900 dark:text-slate-100 text-base hover:text-brand-600 transition-colors break-all"
                        >
                          {order.order_number}
                        </Link>
                        <button
                          onClick={(e) => handleCopyOrderNumber(e, order.order_number)}
                          className="text-slate-400 hover:text-slate-600 p-1 rounded"
                          title="Copy order number"
                        >
                          {copiedOrderId === order.order_number ? (
                            <Check className="w-3.5 h-3.5 text-emerald-600" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                        </button>
                        <OrderStatusBadge status={order.status} size="sm" />
                      </div>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        Placed on{' '}
                        {new Date(order.created_at).toLocaleDateString('en-US', {
                          year: 'numeric',
                          month: 'short',
                          day: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </p>
                    </div>

                    <div className="flex items-center gap-2 flex-wrap">
                      <PaymentStatusBadge status={order.payment_status} />
                      <FulfillmentStatusBadge status={order.fulfillment_status} />
                      {isArchived && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500 bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded-full">
                          <Archive className="w-3 h-3" /> Archived
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Middle Content: Items Preview */}
                  <div className="space-y-2">
                    {order.items_summary && order.items_summary.length > 0 ? (
                      <div className="space-y-1.5">
                        {order.items_summary.map((it) => (
                          <div
                            key={it.id}
                            className="flex items-start justify-between gap-3 text-xs text-slate-600 dark:text-slate-300"
                          >
                            <span className="font-medium text-slate-900 dark:text-slate-100 truncate min-w-0 flex-1 max-w-md">
                              {it.quantity} &times; {it.product_name}
                            </span>
                            <span className="font-mono text-slate-700 dark:text-slate-300 font-semibold whitespace-nowrap shrink-0">
                              {formatCurrency(it.line_total, order.currency)}
                            </span>
                          </div>
                        ))}
                        {order.item_count > order.items_summary.length && (
                          <p className="text-[11px] text-slate-400">
                            +{order.item_count - order.items_summary.length} more item(s)...
                          </p>
                        )}
                      </div>
                    ) : (
                      <p className="text-xs text-slate-500">
                        {order.item_count} {order.item_count === 1 ? 'item' : 'items'} in order.
                      </p>
                    )}
                  </div>

                  {/* Bottom Bar: Total, Primary Actions, Dropdown Actions */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-3 border-t border-slate-100 dark:border-slate-800">
                    <div className="flex items-center gap-6">
                      <div>
                        <span className="text-slate-400 text-xs block">Order Total</span>
                        <span className="font-extrabold text-slate-900 dark:text-slate-100 text-base whitespace-nowrap">
                          {formatCurrency(order.total, order.currency)}
                        </span>
                      </div>
                    </div>

                    {/* Action Buttons based on order lifecycle */}
                    <div className="flex items-center gap-2 flex-wrap">
                      {/* 1. View Details (Always available) */}
                      <Link to={`/orders/${order.id}`}>
                        <Button variant="outline" size="sm" className="rounded-xl flex items-center gap-1.5 text-xs">
                          <span>View Details</span>
                          <ChevronRight className="w-3.5 h-3.5" />
                        </Button>
                      </Link>

                      {/* 2. Download Invoice */}
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleDownloadInvoice(order.id, order.order_number)}
                        className="rounded-xl flex items-center gap-1.5 text-xs text-slate-700 hover:text-slate-900"
                        title="Download PDF invoice"
                      >
                        <FileText className="w-3.5 h-3.5 text-slate-500" />
                        <span>Invoice</span>
                      </Button>

                      {/* 3. Reorder (Delivered or Cancelled) */}
                      {(isDelivered || isCancelled) && (
                        <Button
                          variant="outline"
                          size="sm"
                          disabled={isReordering}
                          onClick={() => handleReorder(order.id)}
                          className="rounded-xl flex items-center gap-1.5 text-xs text-brand-600 border-brand-200 hover:bg-brand-50"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          <span>Reorder</span>
                        </Button>
                      )}

                      {/* 4. Cancel Order (Pending or Confirmed & unfulfilled) */}
                      {isCancellable && (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => setOrderToCancel(order)}
                          className="rounded-xl flex items-center gap-1.5 text-xs text-rose-600 border-rose-200 hover:bg-rose-50"
                        >
                          <XCircle className="w-3.5 h-3.5" />
                          <span>Cancel Order</span>
                        </Button>
                      )}

                      {/* 5. Request Return (Delivered & eligible) */}
                      {isDelivered && order.is_return_eligible && (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => setOrderToReturn(order)}
                          className="rounded-xl flex items-center gap-1.5 text-xs text-amber-700 border-amber-200 hover:bg-amber-50"
                        >
                          <Undo2 className="w-3.5 h-3.5" />
                          <span>Request Return</span>
                        </Button>
                      )}

                      {/* 6. Archive or Restore */}
                      {isArchived ? (
                        <Button
                          variant="outline"
                          size="sm"
                          disabled={isRestoring}
                          onClick={() => setOrderToRestore(order)}
                          className="rounded-xl flex items-center gap-1.5 text-xs text-slate-500 hover:text-slate-800"
                          title="Restore to active order history"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          <span>Restore</span>
                        </Button>
                      ) : (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => setOrderToArchive(order)}
                          className="rounded-xl flex items-center gap-1.5 text-xs text-slate-400 hover:text-slate-700"
                          title="Hide from active order list"
                        >
                          <Archive className="w-3.5 h-3.5" />
                          <span>Archive</span>
                        </Button>
                      )}
                    </div>
                  </div>
                </CardBody>
              </Card>
            );
          })}
        </div>
      )}

      {/* MODAL: Cancel Order */}
      {orderToCancel && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 rounded-3xl shadow-2xl max-w-md w-full max-h-[90vh] overflow-y-auto p-4 sm:p-6 space-y-4 border border-slate-200 dark:border-slate-800">
            <div className="flex items-center gap-3 text-rose-600">
              <div className="w-10 h-10 rounded-2xl bg-rose-50 flex items-center justify-center text-rose-600 shrink-0">
                <XCircle className="w-6 h-6" />
              </div>
              <div className="min-w-0">
                <h3 className="text-lg font-extrabold text-slate-900 dark:text-slate-100 break-words">
                  Cancel Order {orderToCancel.order_number}?
                </h3>
                <p className="text-xs text-slate-500">This action will immediately stop order fulfillment.</p>
              </div>
            </div>

            <p className="text-sm text-slate-600 dark:text-slate-300">
              Are you sure you want to cancel this order? Any deducted stock will be automatically returned to inventory.
            </p>

            <div className="space-y-1.5">
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                Reason for cancellation (Optional)
              </label>
              <textarea
                rows={3}
                value={cancelReason}
                onChange={(e) => setCancelReason(e.target.value)}
                placeholder="E.g., Changed mind, ordered by mistake, found alternative..."
                className="w-full text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 p-3 text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-brand-500 focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2 sm:gap-3 pt-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setOrderToCancel(null)}
                disabled={isCancelling}
                className="rounded-xl"
              >
                Keep Order
              </Button>
              <Button
                variant="danger"
                size="sm"
                onClick={handleConfirmCancel}
                disabled={isCancelling}
                className="rounded-xl bg-rose-600 hover:bg-rose-700 text-white"
              >
                {isCancelling ? <LoadingSpinner size="sm" /> : 'Confirm Cancellation'}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: Archive Order */}
      {orderToArchive && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 rounded-3xl shadow-2xl max-w-md w-full max-h-[90vh] overflow-y-auto p-4 sm:p-6 space-y-4 border border-slate-200 dark:border-slate-800">
            <div className="flex items-center gap-3 text-brand-600">
              <div className="w-10 h-10 rounded-2xl bg-brand-50 flex items-center justify-center text-brand-600">
                <Archive className="w-6 h-6" />
              </div>
              <h3 className="text-lg font-extrabold text-slate-900 dark:text-slate-100">
                Archive Order {orderToArchive.order_number}?
              </h3>
            </div>

            <p className="text-sm text-slate-600 dark:text-slate-300">
              Archiving hides this order from your default order history list. Your payment records, invoices, and tracking details remain preserved and accessible anytime from the <strong>Archived Orders</strong> tab.
            </p>

            <div className="flex flex-wrap items-center justify-end gap-2 sm:gap-3 pt-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setOrderToArchive(null)}
                className="rounded-xl"
              >
                Cancel
              </Button>
              <Button
                variant="primary"
                size="sm"
                onClick={handleConfirmArchive}
                disabled={isArchiving}
                className="rounded-xl"
              >
                {isArchiving ? <LoadingSpinner size="sm" /> : 'Archive Order'}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: Restore Order */}
      {orderToRestore && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 rounded-3xl shadow-2xl max-w-md w-full max-h-[90vh] overflow-y-auto p-4 sm:p-6 space-y-4 border border-slate-200 dark:border-slate-800">
            <div className="flex items-center gap-3 text-brand-600">
              <div className="w-10 h-10 rounded-2xl bg-brand-50 flex items-center justify-center text-brand-600">
                <RotateCcw className="w-6 h-6" />
              </div>
              <h3 className="text-lg font-extrabold text-slate-900 dark:text-slate-100">
                Restore Order {orderToRestore.order_number}?
              </h3>
            </div>

            <p className="text-sm text-slate-600 dark:text-slate-300">
              This will restore the order to your main Active Order History list.
            </p>

            <div className="flex flex-wrap items-center justify-end gap-2 sm:gap-3 pt-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setOrderToRestore(null)}
                className="rounded-xl"
              >
                Cancel
              </Button>
              <Button
                variant="primary"
                size="sm"
                onClick={handleConfirmRestore}
                disabled={isRestoring}
                className="rounded-xl"
              >
                {isRestoring ? <LoadingSpinner size="sm" /> : 'Restore Order'}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: Request Return */}
      {orderToReturn && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 rounded-3xl shadow-2xl max-w-md w-full max-h-[90vh] overflow-y-auto p-4 sm:p-6 space-y-4 border border-slate-200 dark:border-slate-800">
            <div className="flex items-center gap-3 text-amber-600">
              <div className="w-10 h-10 rounded-2xl bg-amber-50 flex items-center justify-center text-amber-600">
                <Undo2 className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-lg font-extrabold text-slate-900 dark:text-slate-100">
                  Request Return
                </h3>
                <p className="text-xs text-slate-500">Order #{orderToReturn.order_number}</p>
              </div>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1">
                  Reason for Return *
                </label>
                <select
                  value={returnReason}
                  onChange={(e) => setReturnReason(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-brand-500"
                >
                  <option value="defective">Defective or Damaged Product</option>
                  <option value="wrong_item">Received Wrong Item or Size</option>
                  <option value="not_as_described">Item Not as Described / Pictured</option>
                  <option value="changed_mind">Changed Mind</option>
                  <option value="other">Other Reason</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1">
                  Additional Details
                </label>
                <textarea
                  rows={3}
                  value={returnDetails}
                  onChange={(e) => setReturnDetails(e.target.value)}
                  placeholder="Please describe the condition of the item or reason for return..."
                  className="w-full text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 p-3 text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-brand-500 focus:outline-none"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2 sm:gap-3 pt-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setOrderToReturn(null)}
                className="rounded-xl"
              >
                Cancel
              </Button>
              <Button
                variant="primary"
                size="sm"
                onClick={handleConfirmReturn}
                disabled={isSubmittingReturn}
                className="rounded-xl"
              >
                {isSubmittingReturn ? <LoadingSpinner size="sm" /> : 'Submit Return Request'}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
