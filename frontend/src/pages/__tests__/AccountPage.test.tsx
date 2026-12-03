import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, it, expect, vi } from 'vitest';
import { AccountPage } from '../AccountPage';
import { renderWithProviders } from '@/test/utils';
import type { OrderSummaryItem } from '@/types/orders';

const mockOrders: OrderSummaryItem[] = [
  {
    id: 'ord-101',
    order_number: 'ORD-20261028-1001',
    status: 'pending',
    payment_status: 'paid',
    fulfillment_status: 'unfulfilled',
    subtotal: '89.99',
    shipping_fee: '0.00',
    discount_amount: '0.00',
    tax_amount: '0.00',
    total: '89.99',
    currency: 'ETB',
    item_count: 1,
    is_archived: false,
    is_cancellable: true,
    is_return_eligible: false,
    created_at: '2026-10-28T10:00:00Z',
    updated_at: '2026-10-28T10:00:00Z',
  },
  {
    id: 'ord-102',
    order_number: 'ORD-20261028-1002',
    status: 'completed',
    payment_status: 'paid',
    fulfillment_status: 'delivered',
    subtotal: '150.00',
    shipping_fee: '0.00',
    discount_amount: '0.00',
    tax_amount: '0.00',
    total: '150.00',
    currency: 'ETB',
    item_count: 2,
    is_archived: false,
    is_cancellable: false,
    is_return_eligible: true,
    created_at: '2026-10-25T10:00:00Z',
    updated_at: '2026-10-26T10:00:00Z',
  },
];

const mockLogout = vi.fn();

vi.mock('@/services/ordersApi', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/services/ordersApi')>();
  return {
    ...actual,
    useGetOrdersQuery: () => ({
      data: mockOrders,
      isLoading: false,
      isError: false,
      refetch: vi.fn(),
    }),
  };
});

vi.mock('@/services/authApi', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/services/authApi')>();
  return {
    ...actual,
    useLogoutMutation: () => [
      mockLogout,
      { isLoading: false },
    ],
  };
});

describe('AccountPage', () => {
  it('renders customer profile information and order stats', () => {
    renderWithProviders(<AccountPage />, {
      preloadedState: {
        auth: {
          user: {
            email: 'sarah.connor@example.com',
            full_name: 'Sarah Connor',
          },
          isAuthenticated: true,
          isHydrating: false,
        },
      },
    });

    expect(screen.getByRole('heading', { name: /customer account/i })).toBeInTheDocument();
    expect(screen.getAllByText('Sarah Connor')[0]).toBeInTheDocument();
    expect(screen.getAllByText('sarah.connor@example.com')[0]).toBeInTheDocument();

    // Stats
    expect(screen.getByText('Total Orders')).toBeInTheDocument();
    expect(screen.getByText('In Progress')).toBeInTheDocument();
    expect(screen.getByText('Delivered')).toBeInTheDocument();

    // Recent orders
    expect(screen.getByText('ORD-20261028-1001')).toBeInTheDocument();
  });

  it('triggers logout flow on sign out button click', async () => {
    const user = userEvent.setup();
    mockLogout.mockReturnValue({
      unwrap: vi.fn().mockResolvedValue({ message: 'Logged out successfully' }),
    });

    const { store } = renderWithProviders(<AccountPage />, {
      preloadedState: {
        auth: {
          user: {
            email: 'sarah.connor@example.com',
            full_name: 'Sarah Connor',
          },
          isAuthenticated: true,
          isHydrating: false,
        },
      },
    });

    const signOutBtn = screen.getByRole('button', { name: /sign out/i });
    await user.click(signOutBtn);

    await waitFor(() => {
      expect(mockLogout).toHaveBeenCalled();
      expect(store.getState().auth.isAuthenticated).toBe(false);
      expect(store.getState().auth.user).toBeNull();
    });
  });
});
