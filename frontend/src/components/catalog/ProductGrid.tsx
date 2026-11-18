import React from 'react';
import { PackageSearch } from 'lucide-react';
import type { ProductListItem } from '@/types/catalog';
import { ProductCard } from './ProductCard';
import { ProductCardSkeleton } from './ProductCardSkeleton';
import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';

interface ProductGridProps {
  products?: ProductListItem[];
  isLoading?: boolean;
  isError?: boolean;
  errorMessage?: string;
  onRetry?: () => void;
  emptyTitle?: string;
  emptyMessage?: string;
}

export const ProductGrid: React.FC<ProductGridProps> = ({
  products = [],
  isLoading = false,
  isError = false,
  errorMessage = 'Failed to load products. Please check connection and try again.',
  onRetry,
  emptyTitle = 'No products found',
  emptyMessage = 'Try adjusting your search criteria, category selection, or filters.',
}) => {
  if (isError) {
    return (
      <div className="py-8">
        <Alert type="error" title="Unable to load catalog">
          <p>{errorMessage}</p>
          {onRetry && (
            <div className="mt-3">
              <Button size="sm" variant="outline" onClick={onRetry}>
                Retry
              </Button>
            </div>
          )}
        </Alert>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div
        data-testid="product-loading-grid"
        className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6"
      >
        {Array.from({ length: 8 }).map((_, idx) => (
          <ProductCardSkeleton key={idx} />
        ))}
      </div>
    );
  }

  if (products.length === 0) {
    return (
      <div
        data-testid="product-empty-state"
        className="text-center py-16 px-4 bg-white dark:bg-slate-900 rounded-xl border border-gray-200 dark:border-slate-800 space-y-3 shadow-sm"
      >
        <div className="w-12 h-12 rounded-full bg-gray-100 dark:bg-slate-800 text-gray-400 dark:text-slate-500 flex items-center justify-center mx-auto">
          <PackageSearch className="w-6 h-6" />
        </div>
        <h3 className="text-lg font-semibold text-gray-800 dark:text-slate-100">{emptyTitle}</h3>
        <p className="text-sm text-gray-500 dark:text-slate-400 max-w-sm mx-auto">{emptyMessage}</p>
      </div>
    );
  }

  return (
    <div
      data-testid="product-grid"
      className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6"
    >
      {products.map((product) => (
        <ProductCard key={product.id} product={product} />
      ))}
    </div>
  );
};
