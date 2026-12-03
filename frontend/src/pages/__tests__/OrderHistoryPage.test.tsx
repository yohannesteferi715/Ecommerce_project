import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { OrderHistoryPage } from '../OrderHistoryPage';
import { renderWithProviders } from '@/test/utils';
import type { OrderSummaryItem, OrderSummaryStats } from '@/types/orders';

const mockOrders: OrderSummaryItem[] = [
  {
    id: 'ord-1',
    order_number: 'ORD-20261028-0001',
    status: 'pending',
    payment_status: 'paid',
    fulfillment_status: 'unfulfilled',
    subtotal: '100.00',
    shipping_fee: '0.00',
    discount_amount: '0.00',
    tax_amount: '0.00',
    total: '100.00',
    currency: 'ETB',
    item_count: 2,
    is_archived: false,
    is_cancellable: true,
    is_return_eligible: false,
    items_summary: [
      {
        id: 'it-1',
        product_name: 'Wireless Headphones',
        quantity: 2,
        unit_price: '50.00',
        line_total: '100.00',
      },
    ],
    created_at: '2026-10-28T10:00:00Z',
    updated_at: '2026-10-28T10:00:00Z',
  },
  {
    id: 'ord-2',
    order_number: 'ORD-20261028-0002',
    status: 'completed',
    payment_status: 'paid',
    fulfillment_status: 'delivered',
    subtotal: '250.00',
    shipping_fee: '15.00',
    discount_amount: '0.00',
    tax_amount: '0.00',
    total: '265.00',
    currency: 'ETB',
    item_count: 3,
    is_archived: false,
    is_cancellable: false,
    is_return_eligible: true,
    created_at: '2026-10-25T14:30:00Z',
    updated_at: '2026-10-27T16:00:00Z',
  },
  {
    id: 'ord-3',
    order_number: 'ORD-20261028-0003',
    status: 'cancelled',
    payment_status: 'unpaid',
    fulfillment_status: 'unfulfilled',
    subtotal: '50.00',
    shipping_fee: '5.00',
    discount_amount: '0.00',
    tax_amount: '0.00',
    total: '55.00',
    currency: 'ETB',
    item_count: 1,
    is_archived: false,
    is_cancellable: false,
    is_return_eligible: false,
    created_at: '2026-10-20T09:00:00Z',
    updated_at: '2026-10-20T09:15:00Z',
  },
];

const mockStats: OrderSummaryStats = {
  total_orders: 3,
  pending_orders: 1,
  in_transit_orders: 0,
  delivered_orders: 1,
  cancelled_orders: 1,
  archived_orders: 0,
};

let currentOrders = mockOrders;

vi.mock('@/services/ordersApi', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/services/ordersApi')>();
  return {
    ...actual,
    useGetOrdersQuery: (params?: any) => {
      let filtered = currentOrders;
      if (params?.status === 'delivered') {
        filtered = currentOrders.filter(
          (o) => o.status === 'completed' || o.fulfillment_status === 'delivered'
        );
      } else if (params?.status === 'cancelled') {
        filtered = currentOrders.filter((o) => o.status === 'cancelled');
      }
      return {
        data: filtered,
        isLoading: false,
        isFetching: false,
        isError: false,
        refetch: vi.fn(),
      };
    },
    useGetOrderSummaryQuery: () => ({
      data: mockStats,
      isLoading: false,
      refetch: vi.fn(),
    }),
    useCancelOrderMutation: () => [vi.fn().mockResolvedValue({}), { isLoading: false }],
    useArchiveOrderMutation: () => [vi.fn().mockResolvedValue({}), { isLoading: false }],
    useRestoreOrderMutation: () => [vi.fn().mockResolvedValue({}), { isLoading: false }],
    useReorderMutation: () => [
      vi.fn().mockResolvedValue({
        added_items: [],
        unavailable_items: [],
        cart_item_count: 0,
        message: 'Reordered',
      }),
      { isLoading: false },
    ],
    useRequestReturnMutation: () => [vi.fn().mockResolvedValue({}), { isLoading: false }],
  };
});

describe('OrderHistoryPage', () => {
  beforeEach(() => {
    currentOrders = mockOrders;
  });

  it('renders order list, summary statistics, and search bar', () => {
    renderWithProviders(<OrderHistoryPage />);

    expect(screen.getByRole('heading', { name: /order history/i })).toBeInTheDocument();
    expect(screen.getByText('ORD-20261028-0001')).toBeInTheDocument();
    expect(screen.getByText('ORD-20261028-0002')).toBeInTheDocument();
    expect(screen.getByText('ORD-20261028-0003')).toBeInTheDocument();
    expect(screen.getAllByText('ETB 100.00').length).toBeGreaterThan(0);
    expect(screen.getByText('ETB 265.00')).toBeInTheDocument();

    // Summary statistics cards
    expect(screen.getByText('Total Orders')).toBeInTheDocument();
    expect(screen.getAllByText('Pending').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Delivered').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Cancelled').length).toBeGreaterThan(0);

    // Search and filter presets
    expect(
      screen.getByPlaceholderText(/search by order # or item name/i)
    ).toBeInTheDocument();
    expect(screen.getByText('Last 30 Days')).toBeInTheDocument();
  });

  it('filters orders when tabs are clicked', async () => {
    const user = userEvent.setup();
    renderWithProviders(<OrderHistoryPage />);

    // Click 'Delivered' tab
    const deliveredTab = screen.getByRole('button', { name: /delivered/i });
    await user.click(deliveredTab);

    expect(screen.getByText('ORD-20261028-0002')).toBeInTheDocument();
    expect(screen.queryByText('ORD-20261028-0001')).not.toBeInTheDocument();
    expect(screen.queryByText('ORD-20261028-0003')).not.toBeInTheDocument();

    // Click 'Cancelled' tab
    const cancelledTab = screen.getByRole('button', { name: /cancelled/i });
    await user.click(cancelledTab);

    expect(screen.getByText('ORD-20261028-0003')).toBeInTheDocument();
    expect(screen.queryByText('ORD-20261028-0001')).not.toBeInTheDocument();
    expect(screen.queryByText('ORD-20261028-0002')).not.toBeInTheDocument();
  });

  it('displays empty state when user has zero orders', () => {
    currentOrders = [];
    renderWithProviders(<OrderHistoryPage />);

    expect(screen.getByText(/no orders found/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /start shopping/i })).toBeInTheDocument();
  });
});
