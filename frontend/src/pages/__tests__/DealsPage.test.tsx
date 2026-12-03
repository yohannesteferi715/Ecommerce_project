import { screen } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import { DealsPage } from '../DealsPage';
import { renderWithProviders } from '@/test/utils';

vi.mock('@/services/catalogApi', async () => {
  const actual = await vi.importActual('@/services/catalogApi');
  return {
    ...actual,
    useGetDealsQuery: vi.fn().mockReturnValue({
      data: {
        count: 1,
        next: null,
        previous: null,
        results: [
          {
            id: 1,
            name: 'Holiday Super Flash Sale',
            description: 'Overriding discounts for loyal shoppers',
            start_date: '2026-11-01T00:00:00Z',
            end_date: '2026-11-10T23:59:59Z',
            dynamic_status: 'ACTIVE',
            is_featured: true,
            item_count: 1,
            items: [
              {
                id: 101,
                deal_id: 1,
                variant_id: 5,
                variant: {
                  id: 5,
                  sku: 'PHONE-001',
                  product_id: 10,
                  product_name: 'Smart Phone X',
                  product_slug: 'smart-phone-x',
                  regular_price: '25000.00',
                  existing_discount_price: '22000.00',
                  stock: 20,
                  is_active: true,
                  image_url: null,
                  attributes_summary: [{ attribute: 'Color', value: 'Midnight Blue' }],
                },
                deal_price: '18000.00',
                quantity_limit: 10,
                quantity_sold: 2,
                remaining_quantity: 8,
                discount_percentage: 28.0,
                is_sold_out: false,
                is_available: true,
                created_at: '2026-11-01T00:00:00Z',
              },
            ],
          },
        ],
      },
      isLoading: false,
      isError: false,
    }),
    useGetFeaturedDealsQuery: vi.fn().mockReturnValue({
      data: { count: 0, next: null, previous: null, results: [] },
      isLoading: false,
    }),
  };
});

vi.mock('@/services/cartApi', async () => {
  const actual = await vi.importActual('@/services/cartApi');
  return {
    ...actual,
    useAddItemMutation: vi.fn().mockReturnValue([vi.fn(), { isLoading: false }]),
  };
});

describe('DealsPage', () => {
  it('renders active campaign header and items', () => {
    renderWithProviders(<DealsPage />);

    expect(screen.getByText(/Flash Deals & Special Sales/i)).toBeInTheDocument();
    expect(screen.getByText('Holiday Super Flash Sale')).toBeInTheDocument();
    expect(screen.getByText('Smart Phone X')).toBeInTheDocument();
    expect(screen.getByText('ETB 18,000.00')).toBeInTheDocument();
    expect(screen.getByText('ETB 25,000.00')).toBeInTheDocument();
    expect(screen.getByText(/-28% OFF/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Claim Deal/i })).toBeInTheDocument();
  });
});
