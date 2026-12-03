import { screen } from '@testing-library/react';
import { describe, it, expect } from 'vitest';
import { OrderConfirmationPage } from '../OrderConfirmationPage';
import { renderWithProviders } from '@/test/utils';
import type { OrderDetail } from '@/types/orders';

describe('OrderConfirmationPage', () => {
  const mockOrder: OrderDetail = {
    id: 'b123e456-789a-bcde-f012-3456789abcde',
    order_number: 'ORD-20261028-TEST1',
    status: 'pending',
    payment_status: 'unpaid',
    fulfillment_status: 'unfulfilled',
    subtotal: '59.98',
    shipping_fee: '0.00',
    discount_amount: '0.00',
    tax_amount: '0.00',
    total: '59.98',
    currency: 'ETB',
    item_count: 1,
    is_archived: false,
    is_cancellable: true,
    is_return_eligible: false,
    created_at: '2026-10-28T18:00:00Z',
    updated_at: '2026-10-28T18:00:00Z',
    shipping_address: {
      full_name: 'Alice Johnson',
      line1: '456 Pine St',
      city: 'Seattle',
      state: 'WA',
      postal_code: '98101',
      country: 'USA',
    },
    items: [
      {
        id: 'item-1',
        variant: 1,
        product_name: 'Premium Leather Wallet',
        sku: 'WALLET-BLK',
        variant_attributes: [],
        unit_price: '59.98',
        quantity: 1,
        line_total: '59.98',
      },
    ],
  };

  it('renders confirmed order details from router state', () => {
    renderWithProviders(<OrderConfirmationPage />, {
      routerInitialEntries: [
        {
          pathname: `/checkout/confirmation/${mockOrder.id}`,
          state: { order: mockOrder },
        },
      ],
    });

    expect(screen.getByRole('heading', { name: /order confirmed!/i })).toBeInTheDocument();
    expect(screen.getByText('ORD-20261028-TEST1')).toBeInTheDocument();
    expect(screen.getByText('PENDING')).toBeInTheDocument();
    expect(screen.getByText('UNPAID')).toBeInTheDocument();
    expect(screen.getByText('Premium Leather Wallet')).toBeInTheDocument();
    expect(screen.getByText('Alice Johnson')).toBeInTheDocument();
    expect(screen.getByText('456 Pine St')).toBeInTheDocument();
  });
});
