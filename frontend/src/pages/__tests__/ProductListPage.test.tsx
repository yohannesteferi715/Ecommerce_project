import { screen, fireEvent } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { ProductListPage } from '../ProductListPage';
import { renderWithProviders } from '@/test/utils';
import * as catalogApi from '@/services/catalogApi';

const mockProductsPage1 = Array.from({ length: 12 }, (_, i) => ({
  id: i + 1,
  name: `Habesha Item ${i + 1}`,
  slug: `habesha-item-${i + 1}`,
  category: 1,
  category_name: 'Apparel',
  is_active: true,
  featured_image_url: 'https://example.com/img.jpg',
  views_count: 100,
  sales_count: 20,
  min_price: '500.00',
  max_price: '500.00',
  average_rating: 4.5,
  created_at: '2026-11-01T00:00:00Z',
}));

const mockProductsPage2 = Array.from({ length: 12 }, (_, i) => ({
  id: i + 13,
  name: `Habesha Item ${i + 13}`,
  slug: `habesha-item-${i + 13}`,
  category: 1,
  category_name: 'Apparel',
  is_active: true,
  featured_image_url: 'https://example.com/img.jpg',
  views_count: 80,
  sales_count: 10,
  min_price: '600.00',
  max_price: '600.00',
  average_rating: 4.8,
  created_at: '2026-11-02T00:00:00Z',
}));

vi.mock('@/services/catalogApi', async () => {
  const actual = await vi.importActual('@/services/catalogApi');
  return {
    ...actual,
    useGetCategoriesQuery: vi.fn().mockReturnValue({
      data: [{ id: 1, name: 'Apparel', slug: 'apparel' }],
      isLoading: false,
    }),
    useGetProductsQuery: vi.fn(),
  };
});

describe('ProductListPage Pagination', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.scrollTo = vi.fn();
  });

  it('renders products on first page and disables Previous button', () => {
    vi.mocked(catalogApi.useGetProductsQuery).mockReturnValue({
      data: {
        count: 24,
        next: 'http://localhost:8000/api/products/?page=2',
        previous: null,
        results: mockProductsPage1,
      },
      isLoading: false,
      isFetching: false,
      isError: false,
      refetch: vi.fn(),
    } as any);

    renderWithProviders(<ProductListPage />);

    expect(screen.getByText('Habesha Item 1')).toBeInTheDocument();
    expect(screen.getByText('Habesha Item 12')).toBeInTheDocument();
    expect(screen.getByText(/Showing/i)).toHaveTextContent('Showing 1 to 12 of 24 products');
    expect(screen.getByText(/\(Page 1 of 2\)/i)).toBeInTheDocument();

    const prevButton = screen.getByTestId('pagination-prev');
    const nextButton = screen.getByTestId('pagination-next');
    expect(prevButton).toBeDisabled();
    expect(nextButton).toBeEnabled();

    const page1Btn = screen.getByTestId('pagination-page-1');
    const page2Btn = screen.getByTestId('pagination-page-2');
    expect(page1Btn).toHaveAttribute('aria-current', 'page');
    expect(page2Btn).not.toHaveAttribute('aria-current');
  });

  it('disables Next button when user is on the last page', () => {
    vi.mocked(catalogApi.useGetProductsQuery).mockReturnValue({
      data: {
        count: 24,
        next: null,
        previous: 'http://localhost:8000/api/products/?page=1',
        results: mockProductsPage2,
      },
      isLoading: false,
      isFetching: false,
      isError: false,
      refetch: vi.fn(),
    } as any);

    // Render with page 2 in initial route
    renderWithProviders(<ProductListPage />, { routerInitialEntries: ['/products?page=2'] });

    expect(screen.getByText('Habesha Item 13')).toBeInTheDocument();
    expect(screen.getByText(/Showing/i)).toHaveTextContent('Showing 13 to 24 of 24 products');

    const prevButton = screen.getByTestId('pagination-prev');
    const nextButton = screen.getByTestId('pagination-next');
    expect(prevButton).toBeEnabled();
    expect(nextButton).toBeDisabled();

    const page2Btn = screen.getByTestId('pagination-page-2');
    expect(page2Btn).toHaveAttribute('aria-current', 'page');
  });

  it('navigates to the next page when Next button is clicked', () => {
    const mockUseGetProductsQuery = vi.mocked(catalogApi.useGetProductsQuery);
    mockUseGetProductsQuery.mockReturnValue({
      data: {
        count: 24,
        next: 'http://localhost:8000/api/products/?page=2',
        previous: null,
        results: mockProductsPage1,
      },
      isLoading: false,
      isFetching: false,
      isError: false,
      refetch: vi.fn(),
    } as any);

    renderWithProviders(<ProductListPage />);

    const nextButton = screen.getByTestId('pagination-next');
    fireEvent.click(nextButton);

    // Query should have been re-invoked with page: 2
    expect(mockUseGetProductsQuery).toHaveBeenLastCalledWith(
      expect.objectContaining({ page: 2 })
    );
  });

  it('navigates to specific page when page number button is clicked', () => {
    const mockUseGetProductsQuery = vi.mocked(catalogApi.useGetProductsQuery);
    mockUseGetProductsQuery.mockReturnValue({
      data: {
        count: 36,
        next: 'http://localhost:8000/api/products/?page=2',
        previous: null,
        results: mockProductsPage1,
      },
      isLoading: false,
      isFetching: false,
      isError: false,
      refetch: vi.fn(),
    } as any);

    renderWithProviders(<ProductListPage />);

    const page3Btn = screen.getByTestId('pagination-page-3');
    fireEvent.click(page3Btn);

    expect(mockUseGetProductsQuery).toHaveBeenLastCalledWith(
      expect.objectContaining({ page: 3 })
    );
  });

  it('displays loading skeleton state when fetching products', () => {
    vi.mocked(catalogApi.useGetProductsQuery).mockReturnValue({
      data: undefined,
      isLoading: true,
      isFetching: true,
      isError: false,
      refetch: vi.fn(),
    } as any);

    renderWithProviders(<ProductListPage />);

    expect(screen.getByTestId('product-loading-grid')).toBeInTheDocument();
  });

  it('handles invalid out-of-bounds page gracefully with return to page 1 option', () => {
    vi.mocked(catalogApi.useGetProductsQuery).mockReturnValue({
      data: undefined,
      isLoading: false,
      isFetching: false,
      isError: true,
      refetch: vi.fn(),
    } as any);

    renderWithProviders(<ProductListPage />, { routerInitialEntries: ['/products?page=999'] });

    expect(
      screen.getByText(/Page 999 could not be found or has no matching items/i)
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: /Return to Page 1/i })
    ).toBeInTheDocument();
  });
});
