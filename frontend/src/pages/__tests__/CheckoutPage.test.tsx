import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { CheckoutPage } from '../CheckoutPage';
import { renderWithProviders } from '@/test/utils';
import * as ordersApiModule from '@/services/ordersApi';
import * as cartApiModule from '@/services/cartApi';

const mockCart = {
  id: 1,
  status: 'active',
  items: [
    {
      id: 1,
      variant: {
        id: 101,
        sku: 'SKU-SHIRT-M',
        product_id: 1,
        product_name: 'Cotton Shirt',
        price: '30.00',
        discount_price: null,
      },
      quantity: 1,
      unit_price: '30.00',
      line_total: '30.00',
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
  subtotal: '30.00',
  item_count: 1,
  total_units: 1,
  created_at: '',
  updated_at: '',
};

describe('CheckoutPage', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
  });

  it('validates required address fields before submitting', async () => {
    vi.spyOn(cartApiModule, 'useGetCartQuery').mockReturnValue({
      data: mockCart,
      isLoading: false,
      isError: false,
    } as unknown as ReturnType<typeof cartApiModule.useGetCartQuery>);

    const submitMock = vi.fn();
    vi.spyOn(ordersApiModule, 'useCheckoutMutation').mockReturnValue([
      submitMock,
      { isLoading: false },
    ] as unknown as ReturnType<typeof ordersApiModule.useCheckoutMutation>);

    const user = userEvent.setup();
    renderWithProviders(<CheckoutPage />);

    const placeOrderBtn = screen.getByRole('button', { name: /place order/i });
    await user.click(placeOrderBtn);

    await waitFor(() => {
      expect(screen.getByText('Full name is required')).toBeInTheDocument();
      expect(screen.getByText('Street address is required')).toBeInTheDocument();
      expect(screen.getByText('City is required')).toBeInTheDocument();
      expect(screen.getByText('Postal code is required')).toBeInTheDocument();
      expect(screen.getByText('Country is required')).toBeInTheDocument();
    });

    // submitCheckout should not have been called
    expect(submitMock).not.toHaveBeenCalled();
  });

  it('prevents accidental duplicate submissions when request is in progress', () => {
    vi.spyOn(cartApiModule, 'useGetCartQuery').mockReturnValue({
      data: mockCart,
      isLoading: false,
      isError: false,
    } as unknown as ReturnType<typeof cartApiModule.useGetCartQuery>);

    // Mock isSubmitting = true (in-flight request)
    const submitMock = vi.fn();
    vi.spyOn(ordersApiModule, 'useCheckoutMutation').mockReturnValue([
      submitMock,
      { isLoading: true },
    ] as unknown as ReturnType<typeof ordersApiModule.useCheckoutMutation>);

    renderWithProviders(<CheckoutPage />);

    const submitBtn = screen.getByRole('button', {
      name: /processing transaction.../i,
    });
    expect(submitBtn).toBeDisabled();
    expect(screen.getByRole('status')).toBeInTheDocument();
  });
});
