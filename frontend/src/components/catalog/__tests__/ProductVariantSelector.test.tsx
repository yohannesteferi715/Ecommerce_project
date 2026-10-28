import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, it, expect, vi } from 'vitest';
import { ProductVariantSelector } from '../ProductVariantSelector';
import type { ProductVariant } from '@/types/catalog';

describe('ProductVariantSelector', () => {
  const mockVariants: ProductVariant[] = [
    {
      id: 101,
      product: 1,
      sku: 'SKU-BLUE-L',
      price: '50.00',
      discount_price: '40.00',
      current_price: '40.00',
      is_on_discount: true,
      stock: 12,
      in_stock: true,
      weight: '0.5',
      dimensions: '10x10x5',
      is_active: true,
      variant_attributes: [
        {
          id: 1,
          variant: 101,
          attribute: 1,
          attribute_name: 'Color',
          value: 1,
          value_display: 'Blue',
        },
        {
          id: 2,
          variant: 101,
          attribute: 2,
          attribute_name: 'Size',
          value: 2,
          value_display: 'L',
        },
      ],
      images: [],
      discount_start: null,
      discount_end: null,
      created_at: '',
      updated_at: '',
    },
    {
      id: 102,
      product: 1,
      sku: 'SKU-RED-M',
      price: '50.00',
      discount_price: null,
      current_price: '50.00',
      is_on_discount: false,
      stock: 0,
      in_stock: false,
      weight: '0.5',
      dimensions: '10x10x5',
      is_active: true,
      variant_attributes: [
        {
          id: 3,
          variant: 102,
          attribute: 1,
          attribute_name: 'Color',
          value: 3,
          value_display: 'Red',
        },
        {
          id: 4,
          variant: 102,
          attribute: 2,
          attribute_name: 'Size',
          value: 4,
          value_display: 'M',
        },
      ],
      images: [],
      discount_start: null,
      discount_end: null,
      created_at: '',
      updated_at: '',
    },
  ];

  it('renders variant attributes and stock indicators', () => {
    const onSelect = vi.fn();
    render(
      <ProductVariantSelector
        variants={mockVariants}
        selectedVariant={mockVariants[0]}
        onSelectVariant={onSelect}
      />
    );

    expect(screen.getByText('Color: Blue, Size: L')).toBeInTheDocument();
    expect(screen.getByText('12 in stock')).toBeInTheDocument();
    expect(screen.getByText('Color: Red, Size: M')).toBeInTheDocument();
    expect(screen.getByText('Out of stock')).toBeInTheDocument();
  });

  it('triggers onSelectVariant callback when clicked', async () => {
    const user = userEvent.setup();
    const onSelect = vi.fn();
    render(
      <ProductVariantSelector
        variants={mockVariants}
        selectedVariant={mockVariants[0]}
        onSelectVariant={onSelect}
      />
    );

    const secondVariantBtn = screen.getByText('Color: Red, Size: M').closest('button');
    expect(secondVariantBtn).toBeInTheDocument();
    if (secondVariantBtn) {
      await user.click(secondVariantBtn);
      expect(onSelect).toHaveBeenCalledWith(mockVariants[1]);
    }
  });
});
