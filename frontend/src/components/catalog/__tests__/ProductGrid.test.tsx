import { screen } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import { ProductGrid } from '../ProductGrid';
import { renderWithProviders } from '@/test/utils';
import type { ProductListItem } from '@/types/catalog';

describe('ProductGrid', () => {
  const mockProducts: ProductListItem[] = [
    {
      id: 1,
      name: 'Item 1',
      slug: 'item-1',
      category: 1,
      category_name: 'Cat 1',
      is_active: true,
      featured_image_url: null,
      views_count: 10,
      sales_count: 5,
      min_price: '19.99',
      max_price: '19.99',
      average_rating: 4.0,
      created_at: '2026-01-01T00:00:00Z',
    },
    {
      id: 2,
      name: 'Item 2',
      slug: 'item-2',
      category: 1,
      category_name: 'Cat 1',
      is_active: true,
      featured_image_url: null,
      views_count: 20,
      sales_count: 15,
      min_price: '29.99',
      max_price: '39.99',
      average_rating: 4.5,
      created_at: '2026-01-02T00:00:00Z',
    },
  ];

  it('renders loading skeleton grid when isLoading is true', () => {
    renderWithProviders(<ProductGrid isLoading />);
    expect(screen.getByTestId('product-loading-grid')).toBeInTheDocument();
  });

  it('renders empty state when products array is empty', () => {
    renderWithProviders(<ProductGrid products={[]} />);
    expect(screen.getByTestId('product-empty-state')).toBeInTheDocument();
    expect(screen.getByText(/no products found/i)).toBeInTheDocument();
  });

  it('renders error state with retry button', () => {
    const handleRetry = vi.fn();
    renderWithProviders(
      <ProductGrid
        isError
        errorMessage="Failed to fetch items"
        onRetry={handleRetry}
      />
    );
    expect(screen.getByText('Failed to fetch items')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /retry/i })).toBeInTheDocument();
  });

  it('renders product cards for each item', () => {
    renderWithProviders(<ProductGrid products={mockProducts} />);
    expect(screen.getByText('Item 1')).toBeInTheDocument();
    expect(screen.getByText('Item 2')).toBeInTheDocument();
  });
});
