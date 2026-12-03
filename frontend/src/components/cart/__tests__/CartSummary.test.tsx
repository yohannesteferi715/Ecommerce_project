import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, it, expect, vi } from 'vitest';
import { CartSummary } from '../CartSummary';
import { renderWithProviders } from '@/test/utils';
import type { Cart } from '@/types/cart';

describe('CartSummary', () => {
  const mockCart: Cart = {
    id: 1,
    status: 'active',
    items: [
      {
        id: 1,
        variant: {
          id: 101,
          sku: 'SKU-1',
          product_id: 1,
          product_name: 'Product 1',
          price: '20.00',
          discount_price: null,
        },
        quantity: 2,
        unit_price: '20.00',
        line_total: '40.00',
        availability: {
          is_active: true,
          in_stock: true,
          stock: 5,
          available: true,
        },
        added_at: '',
        updated_at: '',
      },
    ],
    subtotal: '40.00',
    item_count: 1,
    total_units: 2,
    created_at: '',
    updated_at: '',
  };

  it('renders server-calculated subtotal, item count, and total units', () => {
    renderWithProviders(<CartSummary cart={mockCart} onClearCart={vi.fn()} />);

    expect(screen.getByText('Order Summary')).toBeInTheDocument();
    expect(screen.getByText('ETB 40.00')).toBeInTheDocument();
    expect(screen.getByText('1')).toBeInTheDocument();
    expect(screen.getByText('2')).toBeInTheDocument();
  });

  it('enables checkout when all items are available', () => {
    renderWithProviders(<CartSummary cart={mockCart} onClearCart={vi.fn()} />);

    const checkoutBtn = screen.getByRole('button', {
      name: /proceed to checkout/i,
    });
    expect(checkoutBtn).not.toBeDisabled();
  });

  it('disables checkout when an item is unavailable or out of stock', () => {
    const unavailableCart: Cart = {
      ...mockCart,
      items: [
        {
          ...mockCart.items[0],
          availability: {
            is_active: false,
            in_stock: false,
            stock: 0,
            available: false,
          },
        },
      ],
    };

    renderWithProviders(
      <CartSummary cart={unavailableCart} onClearCart={vi.fn()} />
    );

    const checkoutBtn = screen.getByRole('button', {
      name: /proceed to checkout/i,
    });
    expect(checkoutBtn).toBeDisabled();
    expect(
      screen.getByText(/some items in your cart are currently out of stock/i)
    ).toBeInTheDocument();
  });

  it('calls onClearCart when clear button is clicked', async () => {
    const user = userEvent.setup();
    const handleClear = vi.fn();
    renderWithProviders(<CartSummary cart={mockCart} onClearCart={handleClear} />);

    await user.click(screen.getByRole('button', { name: /clear entire cart/i }));
    expect(handleClear).toHaveBeenCalled();
  });
});
