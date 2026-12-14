import { screen } from '@testing-library/react';
import { describe, it, expect } from 'vitest';
import { ProductCard } from '../ProductCard';
import { renderWithProviders } from '@/test/utils';
import type { ProductListItem } from '@/types/catalog';

describe('ProductCard', () => {
  const mockProduct: ProductListItem = {
    id: 1,
    name: 'Wireless Noise-Canceling Headphones',
    slug: 'wireless-noise-canceling-headphones',
    category: 2,
    category_name: 'Electronics',
    is_active: true,
    featured_image_url: 'https://images.example.com/headphones.jpg',
    views_count: 120,
    sales_count: 45,
    min_price: '79.99',
    max_price: '119.99',
    average_rating: 4.8,
    created_at: '2026-01-15T00:00:00Z',
  };

  it('renders product name, category badge, and rating', () => {
    renderWithProviders(<ProductCard product={mockProduct} />);

    expect(
      screen.getByText('Wireless Noise-Canceling Headphones')
    ).toBeInTheDocument();
    expect(screen.getByText('Electronics')).toBeInTheDocument();
    expect(screen.getByText('4.8')).toBeInTheDocument();
  });

  it('renders price range correctly when min_price and max_price differ', () => {
    renderWithProviders(<ProductCard product={mockProduct} />);

    expect(screen.getByText('ETB 79.99 – ETB 119.99')).toBeInTheDocument();
  });

  it('renders single price when min_price and max_price are equal', () => {
    const singlePriceProduct = {
      ...mockProduct,
      min_price: '49.99',
      max_price: '49.99',
    };
    renderWithProviders(<ProductCard product={singlePriceProduct} />);

    expect(screen.getByText('ETB 49.99')).toBeInTheDocument();
  });

  it('links to the correct product detail page', () => {
    renderWithProviders(<ProductCard product={mockProduct} />);

    const link = screen.getByRole('link');
    expect(link).toHaveAttribute(
      'href',
      '/products/wireless-noise-canceling-headphones'
    );
  });

  it('renders discount badge and original price strikethrough when on discount', () => {
    const discountedProduct: ProductListItem = {
      ...mockProduct,
      min_price: '750.00',
      max_price: '750.00',
      original_min_price: '1000.00',
      discount_percentage: 25,
      applied_promotion: 'variant_discount',
    };
    renderWithProviders(<ProductCard product={discountedProduct} />);

    expect(screen.getByText('-25% OFF')).toBeInTheDocument();
    expect(screen.getByText('ETB 750.00')).toBeInTheDocument();
    expect(screen.getByText('ETB 1,000.00')).toBeInTheDocument();
  });
});
