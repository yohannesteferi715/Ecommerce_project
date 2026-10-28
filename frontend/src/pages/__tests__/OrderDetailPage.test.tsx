import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Routes, Route } from 'react-router-dom';
import { describe, it, expect, vi } from 'vitest';
import { OrderDetailPage } from '../OrderDetailPage';
import { renderWithProviders } from '@/test/utils';
import type { OrderDetail } from '@/types/orders';

const mockOrderDetail: OrderDetail = {
  id: 'test-order-uuid-1',
  order_number: 'ORD-20261028-9999',
  status: 'pending',
  payment_status: 'paid',
  fulfillment_status: 'unfulfilled',
  subtotal: '120.00',
  shipping_fee: '10.00',
  discount_amount: '0.00',
  tax_amount: '0.00',
  total: '130.00',
  currency: 'USD',
  item_count: 1,
  created_at: '2026-10-28T12:00:00Z',
  updated_at: '2026-10-28T12:00:00Z',
  shipping_address: {
    full_name: 'John Doe',
    line1: '123 Main Street',
    city: 'Metropolis',
    postal_code: '12345',
    country: 'United States',
  },
  items: [
    {
      id: 'item-1',
      variant: 101,
      product_name: 'Premium Leather Jacket',
      sku: 'PLJ-BLK-L',
      variant_attributes: [{ Size: 'L', Color: 'Black' }],
      unit_price: '120.00',
      quantity: 1,
      line_total: '120.00',
    },
  ],
};

const mockCancelOrder = vi.fn();
let mockDetailReturn: {
  data: OrderDetail | undefined;
  isLoading: boolean;
  isError: boolean;
  refetch: () => void;
} = {
  data: mockOrderDetail,
  isLoading: false,
  isError: false,
  refetch: vi.fn(),
};

vi.mock('@/services/ordersApi', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/services/ordersApi')>();
  return {
    ...actual,
    useGetOrderByIdQuery: () => mockDetailReturn,
    useCancelOrderMutation: () => [
      mockCancelOrder,
      { isLoading: false },
    ],
  };
});

const renderOrderDetail = () => {
  return renderWithProviders(
    <Routes>
      <Route path="/orders/:orderId" element={<OrderDetailPage />} />
    </Routes>,
    {
      routerInitialEntries: ['/orders/test-order-uuid-1'],
    }
  );
};

describe('OrderDetailPage', () => {
  it('renders order detail information', () => {
    mockDetailReturn = {
      data: mockOrderDetail,
      isLoading: false,
      isError: false,
      refetch: vi.fn(),
    };

    renderOrderDetail();

    expect(screen.getByText('ORD-20261028-9999')).toBeInTheDocument();
    expect(screen.getByText('Premium Leather Jacket')).toBeInTheDocument();
    expect(screen.getByText(/123 Main Street/i)).toBeInTheDocument();
    expect(screen.getByText('$130.00')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /cancel order/i })).toBeInTheDocument();
  });

  it('allows cancelling an eligible order with confirmation', async () => {
    const user = userEvent.setup();
    mockDetailReturn = {
      data: mockOrderDetail,
      isLoading: false,
      isError: false,
      refetch: vi.fn(),
    };

    mockCancelOrder.mockReturnValue({
      unwrap: vi.fn().mockResolvedValue({
        ...mockOrderDetail,
        status: 'cancelled',
      }),
    });

    renderOrderDetail();

    // Click 'Cancel Order' button to open modal
    const cancelBtn = screen.getByRole('button', { name: /cancel order/i });
    await user.click(cancelBtn);

    expect(screen.getByText(/are you sure you want to cancel this order/i)).toBeInTheDocument();

    // Type optional cancellation reason
    const reasonInput = screen.getByPlaceholderText(/changed mind, ordered by mistake/i);
    await user.type(reasonInput, 'Found cheaper elsewhere');

    // Confirm cancellation
    const confirmBtn = screen.getByRole('button', { name: /confirm cancellation/i });
    await user.click(confirmBtn);

    await waitFor(() => {
      expect(mockCancelOrder).toHaveBeenCalledWith({
        orderId: 'test-order-uuid-1',
        reason: 'Found cheaper elsewhere',
      });
      expect(screen.getByText(/your order has been cancelled successfully/i)).toBeInTheDocument();
    });
  });

  it('does not display cancel button when order is completed', () => {
    mockDetailReturn = {
      data: {
        ...mockOrderDetail,
        status: 'completed',
      },
      isLoading: false,
      isError: false,
      refetch: vi.fn(),
    };

    renderOrderDetail();

    expect(screen.queryByRole('button', { name: /cancel order/i })).not.toBeInTheDocument();
  });
});
