import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Package, ChevronRight, ShoppingBag, RefreshCw } from 'lucide-react';
import { useGetOrdersQuery } from '@/services/ordersApi';
import { OrderStatusBadge, PaymentStatusBadge, FulfillmentStatusBadge } from '@/components/orders/OrderStatusBadge';
import { Card, CardBody } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import { Alert } from '@/components/ui/Alert';
import type { OrderStatus, OrderSummaryItem } from '@/types/orders';

type FilterTab = 'all' | 'active' | 'completed' | 'cancelled';

export const OrderHistoryPage: React.FC = () => {
  const { data: orders = [], isLoading, isError, refetch } = useGetOrdersQuery();
  const [activeTab, setActiveTab] = useState<FilterTab>('all');

  const filterOrders = (list: OrderSummaryItem[]): OrderSummaryItem[] => {
    switch (activeTab) {
      case 'active':
        return list.filter((o) => ['pending', 'confirmed', 'processing'].includes(o.status as OrderStatus));
      case 'completed':
        return list.filter((o) => o.status === 'completed');
      case 'cancelled':
        return list.filter((o) => o.status === 'cancelled');
      case 'all':
      default:
        return list;
    }
  };

  const filteredOrders = filterOrders(orders);

  const tabs: { id: FilterTab; label: string; count: number }[] = [
    { id: 'all', label: 'All Orders', count: orders.length },
    {
      id: 'active',
      label: 'Active',
      count: orders.filter((o) => ['pending', 'confirmed', 'processing'].includes(o.status as OrderStatus)).length,
    },
    {
      id: 'completed',
      label: 'Completed',
      count: orders.filter((o) => o.status === 'completed').length,
    },
    {
      id: 'cancelled',
      label: 'Cancelled',
      count: orders.filter((o) => o.status === 'cancelled').length,
    },
  ];

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-4 border-b border-gray-200">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 tracking-tight">Order History</h1>
          <p className="text-sm text-gray-500 mt-1">
            Track, review, or view invoices for all your recent purchases.
          </p>
        </div>
        <Link to="/products">
          <Button variant="outline" size="sm" className="flex items-center gap-2">
            <ShoppingBag className="w-4 h-4" />
            <span>Continue Shopping</span>
          </Button>
        </Link>
      </div>

      {/* Error View */}
      {isError && (
        <Alert type="error" title="Failed to load orders">
          <div className="flex items-center justify-between">
            <span>There was a problem retrieving your orders. Please check your connection.</span>
            <Button variant="outline" size="sm" onClick={() => refetch()} className="ml-4">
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
          <p className="text-sm text-gray-500">Loading your orders...</p>
        </div>
      ) : orders.length === 0 ? (
        /* Empty State (Zero orders placed) */
        <Card>
          <CardBody className="py-16 text-center space-y-4">
            <div className="w-16 h-16 rounded-full bg-brand-50 text-brand-600 flex items-center justify-center mx-auto">
              <Package className="w-8 h-8" />
            </div>
            <h3 className="text-lg font-semibold text-gray-900">No orders yet</h3>
            <p className="text-sm text-gray-500 max-w-sm mx-auto">
              You haven't placed any orders with us yet. Start exploring our catalog to find items you'll love!
            </p>
            <div className="pt-2">
              <Link to="/products">
                <Button variant="primary">Start Shopping</Button>
              </Link>
            </div>
          </CardBody>
        </Card>
      ) : (
        /* Orders List & Tabs */
        <div className="space-y-6">
          {/* Tabs Navigation */}
          <div className="flex border-b border-gray-200 overflow-x-auto">
            {tabs.map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`py-3 px-4 text-sm font-medium border-b-2 whitespace-nowrap transition-colors flex items-center gap-2 ${
                  activeTab === tab.id
                    ? 'border-brand-600 text-brand-600 font-semibold'
                    : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                }`}
              >
                <span>{tab.label}</span>
                <span
                  className={`text-xs px-2 py-0.5 rounded-full ${
                    activeTab === tab.id
                      ? 'bg-brand-100 text-brand-700'
                      : 'bg-gray-100 text-gray-600'
                  }`}
                >
                  {tab.count}
                </span>
              </button>
            ))}
          </div>

          {/* Filtered Orders List */}
          {filteredOrders.length === 0 ? (
            <div className="py-12 text-center text-gray-500 text-sm bg-gray-50 rounded-lg border border-gray-100">
              No orders found in this category.
            </div>
          ) : (
            <div className="space-y-4">
              {filteredOrders.map((order) => (
                <Card key={order.id} className="hover:shadow-md transition-shadow">
                  <CardBody className="p-5">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-gray-100">
                      <div>
                        <div className="flex items-center gap-3">
                          <span className="font-bold text-gray-900 text-base">
                            {order.order_number}
                          </span>
                          <OrderStatusBadge status={order.status} size="sm" />
                        </div>
                        <p className="text-xs text-gray-500 mt-1">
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
                      </div>
                    </div>

                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-4">
                      <div className="flex items-center gap-6 text-sm text-gray-600">
                        <div>
                          <span className="text-gray-400 text-xs block">Items</span>
                          <span className="font-semibold text-gray-900">
                            {order.item_count} {order.item_count === 1 ? 'item' : 'items'}
                          </span>
                        </div>
                        <div>
                          <span className="text-gray-400 text-xs block">Total Amount</span>
                          <span className="font-bold text-gray-900 text-base">
                            ${parseFloat(order.total).toFixed(2)} {order.currency}
                          </span>
                        </div>
                      </div>

                      <Link to={`/orders/${order.id}`}>
                        <Button
                          variant="outline"
                          size="sm"
                          className="w-full sm:w-auto flex items-center justify-center gap-1.5"
                        >
                          <span>View Details</span>
                          <ChevronRight className="w-4 h-4" />
                        </Button>
                      </Link>
                    </div>
                  </CardBody>
                </Card>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
