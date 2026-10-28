import { screen } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import { CartPage } from '../CartPage';
import { renderWithProviders } from '@/test/utils';

vi.mock('@/services/cartApi', async () => {
  const actual = await vi.importActual('@/services/cartApi');
  return {
    ...actual,
    useGetCartQuery: vi.fn().mockReturnValue({
      data: {
        id: 1,
        status: 'active',
        items: [],
        subtotal: '0.00',
        item_count: 0,
        total_units: 0,
        created_at: null,
        updated_at: null,
      },
      isLoading: false,
      isError: false,
    }),
    useSetQuantityMutation: vi.fn().mockReturnValue([vi.fn(), { isLoading: false }]),
    useRemoveItemMutation: vi.fn().mockReturnValue([vi.fn(), { isLoading: false }]),
    useClearCartMutation: vi.fn().mockReturnValue([vi.fn(), { isLoading: false }]),
  };
});

describe('CartPage', () => {
  it('prompts unauthenticated users to sign in', () => {
    renderWithProviders(<CartPage />, {
      preloadedState: { auth: { isAuthenticated: false, isHydrating: false } },
    });

    expect(screen.getByText(/your cart awaits/i)).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: /sign in to view cart/i })
    ).toBeInTheDocument();
  });

  it('renders empty bag state when authenticated and cart has no items', () => {
    renderWithProviders(<CartPage />, {
      preloadedState: {
        auth: {
          isAuthenticated: true,
          isHydrating: false,
          user: { email: 'user@example.com', full_name: 'Customer' },
        },
      },
    });

    expect(screen.getByRole('heading', { name: /shopping cart/i })).toBeInTheDocument();
    expect(screen.getByTestId('cart-empty-state')).toBeInTheDocument();
    expect(screen.getByText(/your bag is empty/i)).toBeInTheDocument();
  });
});
