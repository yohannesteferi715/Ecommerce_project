import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, it, expect, vi } from 'vitest';
import { OrderHistoryPage } from '../OrderHistoryPage';
import { renderWithProviders } from '@/test/utils';
import type { OrderSummaryItem } from '@/types/orders';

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
    currency: 'USD',
    item_count: 2,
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
    currency: 'USD',
    item_count: 3,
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
    currency: 'USD',
    item_count: 1,
    created_at: '2026-10-20T09:00:00Z',
    updated_at: '2026-10-20T09:15:00Z',
  },
];

let mockQueryReturn: {
  data: OrderSummaryItem[] | undefined;
  isLoading: boolean;
  isError: boolean;
  refetch: () => void;
} = {
  data: mockOrders,
  isLoading: false,
  isError: false,
  refetch: vi.fn(),
};

vi.mock('@/services/ordersApi', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/services/ordersApi')>();
  return {
    ...actual,
    useGetOrdersQuery: () => mockQueryReturn,
  };
});

describe('OrderHistoryPage', () => {
  it('renders order list and summary details', () => {
    mockQueryReturn = {
      data: mockOrders,
      isLoading: false,
      isError: false,
      refetch: vi.fn(),
    };

    renderWithProviders(<OrderHistoryPage />);

    expect(screen.getByRole('heading', { name: /order history/i })).toBeInTheDocument();
    expect(screen.getByText('ORD-20261028-0001')).toBeInTheDocument();
    expect(screen.getByText('ORD-20261028-0002')).toBeInTheDocument();
    expect(screen.getByText('ORD-20261028-0003')).toBeInTheDocument();
    expect(screen.getByText('$100.00 USD')).toBeInTheDocument();
    expect(screen.getByText('$265.00 USD')).toBeInTheDocument();
  });

  it('filters orders when tabs are clicked', async () => {
    const user = userEvent.setup();
    mockQueryReturn = {
      data: mockOrders,
      isLoading: false,
      isError: false,
      refetch: vi.fn(),
    };

    renderWithProviders(<OrderHistoryPage />);

    // Click 'Completed' tab
    const completedTab = screen.getByRole('button', { name: /completed/i });
    await user.click(completedTab);

    await waitFor(() => {
      expect(screen.getByText('ORD-20261028-0002')).toBeInTheDocument();
      expect(screen.queryByText('ORD-20261028-0001')).not.toBeInTheDocument();
      expect(screen.queryByText('ORD-20261028-0003')).not.toBeInTheDocument();
    });

    // Click 'Cancelled' tab
    const cancelledTab = screen.getByRole('button', { name: /cancelled/i });
    await user.click(cancelledTab);

    await waitFor(() => {
      expect(screen.getByText('ORD-20261028-0003')).toBeInTheDocument();
      expect(screen.queryByText('ORD-20261028-0001')).not.toBeInTheDocument();
      expect(screen.queryByText('ORD-20261028-0002')).not.toBeInTheDocument();
    });
  });

  it('displays empty state when user has zero orders', () => {
    mockQueryReturn = {
      data: [],
      isLoading: false,
      isError: false,
      refetch: vi.fn(),
    };

    renderWithProviders(<OrderHistoryPage />);

    expect(screen.getByText(/no orders yet/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /start shopping/i })).toBeInTheDocument();
  });
});
