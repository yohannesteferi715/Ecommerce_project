import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { DealsPage } from '../DealsPage';
import { renderWithProviders } from '@/test/utils';
import { useGetDealsQuery, useGetProductsQuery } from '@/services/catalogApi';
import type { Deal } from '@/types/deals';
import type { ProductListItem } from '@/types/catalog';

const mockDeal: Deal = {
  id: 1,
  name: 'Holiday Super Flash Sale',
  description: 'Overriding discounts for loyal shoppers',
  start_date: '2026-11-01T00:00:00Z',
  end_date: '2027-06-12T23:59:59Z',
  dynamic_status: 'ACTIVE',
  is_featured: true,
  item_count: 1,
  created_at: '2026-11-01T00:00:00Z',
  sample_items: [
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
};

const mockSaleProduct: ProductListItem = {
  id: 99,
  name: 'Highland Organic Coffee',
  slug: 'highland-organic-coffee',
  category: 3,
  category_name: 'Groceries',
  is_active: true,
  featured_image_url: null,
  views_count: 55,
  sales_count: 20,
  min_price: '800.00',
  max_price: '800.00',
  original_min_price: '1000.00',
  discount_percentage: 20,
  applied_promotion: 'variant_discount',
  average_rating: 4.9,
  created_at: '2026-11-01T00:00:00Z',
};

vi.mock('@/services/catalogApi', async () => {
  const actual = await vi.importActual('@/services/catalogApi');
  return {
    ...actual,
    useGetDealsQuery: vi.fn(),
    useGetProductsQuery: vi.fn(),
    useGetDealByIdQuery: vi.fn().mockReturnValue({
      data: undefined,
      isFetching: false,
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

const mockedUseGetDealsQuery = vi.mocked(useGetDealsQuery);
const mockedUseGetProductsQuery = vi.mocked(useGetProductsQuery);

function makeDealsQueryResult(results: Deal[]) {
  return {
    data: { count: results.length, next: null, previous: null, results },
    isLoading: false,
    isFetching: false,
    isError: false,
    refetch: vi.fn(),
  } as unknown as ReturnType<typeof useGetDealsQuery>;
}

describe('DealsPage', () => {
  beforeEach(() => {
    mockedUseGetDealsQuery.mockReset();
    mockedUseGetProductsQuery.mockReset();
    mockedUseGetDealsQuery.mockReturnValue(makeDealsQueryResult([mockDeal]));
    mockedUseGetProductsQuery.mockReturnValue({
      data: { count: 1, next: null, previous: null, results: [mockSaleProduct] },
      isLoading: false,
      isFetching: false,
      isError: false,
      refetch: vi.fn(),
    } as unknown as ReturnType<typeof useGetProductsQuery>);
  });

  it('renders active campaign header, search/clear controls, deals, and storewide markdowns', () => {
    renderWithProviders(<DealsPage />);

    expect(screen.getByText(/Flash Deals & Special Sales/i)).toBeInTheDocument();
    expect(screen.getByText('Holiday Super Flash Sale')).toBeInTheDocument();
    expect(screen.getByText('Smart Phone X')).toBeInTheDocument();
    expect(screen.getByText('ETB 18,000.00')).toBeInTheDocument();
    expect(screen.getByText('ETB 25,000.00')).toBeInTheDocument();
    expect(screen.getByText(/-28% OFF/i)).toBeInTheDocument();
    expect(screen.getByText(/Save ETB 7,000\.00/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Claim Deal/i })).toBeInTheDocument();

    // Storewide markdowns showcase below
    expect(screen.getByText(/More Discounted Picks Across the Store/i)).toBeInTheDocument();
    expect(screen.getByText('Highland Organic Coffee')).toBeInTheDocument();

    const searchBtn = screen.getByRole('button', { name: /^Search$/i });
    const clearBtn = screen.getByRole('button', { name: /^Clear$/i });
    expect(searchBtn).toBeEnabled();
    expect(clearBtn).toBeDisabled();
  });

  it('submits search on Search button click, quick chips, and resets cleanly on Clear click', async () => {
    const user = userEvent.setup();
    renderWithProviders(<DealsPage />);

    const input = screen.getByPlaceholderText(/Search deals by campaign, product, or SKU/i);
    const searchBtn = screen.getByRole('button', { name: /^Search$/i });
    const clearBtn = screen.getByRole('button', { name: /^Clear$/i });

    await user.type(input, '  Smart Phone X  ');
    expect(clearBtn).toBeEnabled();

    await user.click(searchBtn);

    await waitFor(() => {
      expect(mockedUseGetDealsQuery).toHaveBeenLastCalledWith({
        upcoming: false,
        search: 'Smart Phone X',
      });
    });

    expect(screen.getByText(/Showing 1 campaign matching/i)).toBeInTheDocument();

    await user.click(clearBtn);

    await waitFor(() => {
      expect(input).toHaveValue('');
      expect(mockedUseGetDealsQuery).toHaveBeenLastCalledWith({
        upcoming: false,
        search: undefined,
      });
    });
    expect(clearBtn).toBeDisabled();

    // Quick chip click triggers immediate search
    await user.click(screen.getByRole('button', { name: 'Honey' }));
    await waitFor(() => {
      expect(mockedUseGetDealsQuery).toHaveBeenLastCalledWith({
        upcoming: false,
        search: 'Honey',
      });
    });
  });

  it('shows search empty state and Clear Search button when no deals match', async () => {
    const user = userEvent.setup();
    mockedUseGetDealsQuery.mockImplementation((arg) => {
      const q = (arg as { search?: string } | undefined)?.search;
      return q === 'NonExistentItem' ? makeDealsQueryResult([]) : makeDealsQueryResult([mockDeal]);
    });

    renderWithProviders(<DealsPage />);

    const input = screen.getByPlaceholderText(/Search deals by campaign, product, or SKU/i);
    await user.type(input, 'NonExistentItem{enter}');

    await waitFor(() => {
      expect(screen.getByText(/No deals matching "NonExistentItem"/i)).toBeInTheDocument();
    });

    await user.click(screen.getByRole('button', { name: /Clear Search/i }));

    await waitFor(() => {
      expect(screen.getByText('Holiday Super Flash Sale')).toBeInTheDocument();
      expect(input).toHaveValue('');
    });
  });
});
