import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Routes, Route } from 'react-router-dom';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { OrderDetailPage } from '../OrderDetailPage';
import { renderWithProviders } from '@/test/utils';
import type { OrderDetail } from '@/types/orders';

const mockOrderDetail: OrderDetail = {
  id: 'test-order-uuid-1',
  order_number: 'ORD-20261028-9999',
  invoice_number: 'INV-ORD-20261028-9999',
  status: 'pending',
  payment_status: 'paid',
  fulfillment_status: 'unfulfilled',
  subtotal: '120.00',
  shipping_fee: '10.00',
  discount_amount: '0.00',
  tax_amount: '0.00',
  total: '130.00',
  currency: 'ETB',
  item_count: 1,
  is_archived: false,
  is_cancellable: true,
  is_return_eligible: false,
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
  return_requests: [],
};

const mockCancelOrder = vi.fn();
const mockArchiveOrder = vi.fn();
const mockRestoreOrder = vi.fn();
const mockReorder = vi.fn();
const mockRequestReturn = vi.fn();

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
    useCancelOrderMutation: () => [mockCancelOrder, { isLoading: false }],
    useArchiveOrderMutation: () => [mockArchiveOrder, { isLoading: false }],
    useRestoreOrderMutation: () => [mockRestoreOrder, { isLoading: false }],
    useReorderMutation: () => [mockReorder, { isLoading: false }],
    useRequestReturnMutation: () => [mockRequestReturn, { isLoading: false }],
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
  beforeEach(() => {
    vi.clearAllMocks();
    mockDetailReturn = {
      data: mockOrderDetail,
      isLoading: false,
      isError: false,
      refetch: vi.fn(),
    };
  });

  it('renders order detail information', () => {
    renderOrderDetail();

    expect(screen.getByText('ORD-20261028-9999')).toBeInTheDocument();
    expect(screen.getByText('Premium Leather Jacket')).toBeInTheDocument();
    expect(screen.getByText(/123 Main Street/i)).toBeInTheDocument();
    expect(screen.getByText('ETB 130.00')).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: /cancel (this )?order/i }).length).toBeGreaterThan(0);
    expect(screen.getAllByRole('button', { name: /invoice \(pdf\)/i }).length).toBeGreaterThan(0);
  });

  it('allows cancelling an eligible order with confirmation', async () => {
    const user = userEvent.setup();

    mockCancelOrder.mockReturnValue({
      unwrap: vi.fn().mockResolvedValue({
        ...mockOrderDetail,
        status: 'cancelled',
      }),
    });

    renderOrderDetail();

    // Click 'Cancel Order' button to open modal
    const cancelBtns = screen.getAllByRole('button', { name: /cancel (this )?order/i });
    await user.click(cancelBtns[0]);

    expect(screen.getByText(/are you sure you want to cancel this order/i)).toBeInTheDocument();

    // Type optional cancellation reason
    const reasonInput = screen.getByPlaceholderText(/ordered wrong size, found better price/i);
    await user.type(reasonInput, 'Found cheaper elsewhere');

    // Confirm cancellation
    const confirmBtn = screen.getByRole('button', { name: /confirm cancellation/i });
    await user.click(confirmBtn);

    await waitFor(() => {
      expect(mockCancelOrder).toHaveBeenCalledWith({
        orderId: 'test-order-uuid-1',
        reason: 'Found cheaper elsewhere',
      });
      expect(screen.getByText(/your order was cancelled successfully/i)).toBeInTheDocument();
    });
  });

  it('does not display cancel button when order is not cancellable', () => {
    mockDetailReturn = {
      data: {
        ...mockOrderDetail,
        status: 'completed',
        fulfillment_status: 'delivered',
        is_cancellable: false,
        is_return_eligible: true,
      },
      isLoading: false,
      isError: false,
      refetch: vi.fn(),
    };

    renderOrderDetail();

    expect(screen.queryByRole('button', { name: /cancel (this )?order/i })).not.toBeInTheDocument();
    // Return button should be visible when eligible
    expect(screen.getByRole('button', { name: /request return \/ refund/i })).toBeInTheDocument();
  });

  it('allows requesting return when order is return eligible', async () => {
    const user = userEvent.setup();
    mockDetailReturn = {
      data: {
        ...mockOrderDetail,
        status: 'completed',
        fulfillment_status: 'delivered',
        is_cancellable: false,
        is_return_eligible: true,
      },
      isLoading: false,
      isError: false,
      refetch: vi.fn(),
    };

    mockRequestReturn.mockReturnValue({
      unwrap: vi.fn().mockResolvedValue({}),
    });

    renderOrderDetail();

    const returnBtn = screen.getByRole('button', { name: /request return \/ refund/i });
    await user.click(returnBtn);

    expect(screen.getByRole('heading', { name: /request return \/ refund/i })).toBeInTheDocument();

    // Select reason
    const reasonSelect = screen.getByLabelText(/reason for return/i);
    await user.selectOptions(reasonSelect, 'wrong_item');

    // Type notes
    const notesInput = screen.getByPlaceholderText(/describe the issue/i);
    await user.type(notesInput, 'Sent size M instead of L');

    // Submit
    const submitBtn = screen.getByRole('button', { name: /submit request/i });
    await user.click(submitBtn);

    await waitFor(() => {
      expect(mockRequestReturn).toHaveBeenCalledWith({
        orderId: 'test-order-uuid-1',
        reason: 'wrong_item',
        details: 'Sent size M instead of L',
      });
      expect(screen.getByText(/return request submitted for order/i)).toBeInTheDocument();
    });
  });
});
