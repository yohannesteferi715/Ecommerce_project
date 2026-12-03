import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, it, expect, vi } from 'vitest';
import { CartItemRow } from '../CartItemRow';
import type { CartItem } from '@/types/cart';

describe('CartItemRow', () => {
  const mockItem: CartItem = {
    id: 1,
    variant: {
      id: 101,
      sku: 'SKU-SHIRT-M',
      product_id: 10,
      product_name: 'Cotton Casual Shirt',
      price: '35.00',
      discount_price: '28.00',
    },
    quantity: 2,
    unit_price: '28.00',
    line_total: '56.00',
    availability: {
      is_active: true,
      in_stock: true,
      stock: 10,
      available: true,
    },
    added_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-01T00:00:00Z',
  };

  it('renders item details, unit price, and line total', () => {
    render(
      <CartItemRow
        item={mockItem}
        onUpdateQuantity={vi.fn()}
        onRemoveItem={vi.fn()}
      />
    );

    expect(screen.getByText('Cotton Casual Shirt')).toBeInTheDocument();
    expect(screen.getByText('SKU-SHIRT-M')).toBeInTheDocument();
    expect(screen.getByText('Unit: ETB 28.00')).toBeInTheDocument();
    expect(screen.getByText('ETB 56.00')).toBeInTheDocument();
    expect(screen.getByText('2')).toBeInTheDocument();
  });

  it('calls onUpdateQuantity when + or - are clicked', async () => {
    const user = userEvent.setup();
    const handleUpdate = vi.fn();
    render(
      <CartItemRow
        item={mockItem}
        onUpdateQuantity={handleUpdate}
        onRemoveItem={vi.fn()}
      />
    );

    await user.click(screen.getByRole('button', { name: /increase quantity/i }));
    expect(handleUpdate).toHaveBeenCalledWith(1, 3);

    await user.click(screen.getByRole('button', { name: /decrease quantity/i }));
    expect(handleUpdate).toHaveBeenCalledWith(1, 1);
  });

  it('calls onRemoveItem when trash button is clicked', async () => {
    const user = userEvent.setup();
    const handleRemove = vi.fn();
    render(
      <CartItemRow
        item={mockItem}
        onUpdateQuantity={vi.fn()}
        onRemoveItem={handleRemove}
      />
    );

    await user.click(
      screen.getByRole('button', { name: /remove cotton casual shirt from cart/i })
    );
    expect(handleRemove).toHaveBeenCalledWith(1);
  });

  it('renders warning when item is unavailable', () => {
    const unavailableItem: CartItem = {
      ...mockItem,
      availability: {
        is_active: false,
        in_stock: false,
        stock: 0,
        available: false,
      },
    };

    render(
      <CartItemRow
        item={unavailableItem}
        onUpdateQuantity={vi.fn()}
        onRemoveItem={vi.fn()}
      />
    );

    expect(screen.getByText(/unavailable/i)).toBeInTheDocument();
    expect(
      screen.getByText(/this item is no longer available/i)
    ).toBeInTheDocument();
  });
});
