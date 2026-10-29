import React, { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  useGetCategoriesQuery,
  useGetProductsQuery,
} from '@/services/catalogApi';
import type { ProductQueryParams } from '@/types/catalog';
import { CategoryNav } from '@/components/catalog/CategoryNav';
import { CatalogFilters } from '@/components/catalog/CatalogFilters';
import { ProductGrid } from '@/components/catalog/ProductGrid';

export const ProductListPage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();

  // Read initial query params from URL
  const categoryParam = searchParams.get('category');
  const searchParam = searchParams.get('search');
  const onSaleParam = searchParams.get('on_sale') as 'true' | 'false' | null;
  const orderingParam = searchParams.get('ordering') as ProductQueryParams['ordering'];

  const [filterParams, setFilterParams] = useState<ProductQueryParams>({
    category: categoryParam ? parseInt(categoryParam, 10) : undefined,
    search: searchParam || undefined,
    ordering: orderingParam || '-created_at',
    on_sale: onSaleParam || undefined,
  });

  // Keep state synchronized with URL search params changes
  useEffect(() => {
    const cat = searchParams.get('category');
    const q = searchParams.get('search');
    const sale = searchParams.get('on_sale') as 'true' | 'false' | null;
    const ord = searchParams.get('ordering') as ProductQueryParams['ordering'];

    setFilterParams((prev) => ({
      ...prev,
      category: cat ? parseInt(cat, 10) : undefined,
      search: q || undefined,
      on_sale: sale || undefined,
      ordering: ord || prev.ordering || '-created_at',
    }));
  }, [searchParams]);

  const {
    data: categories = [],
    isLoading: isCategoriesLoading,
  } = useGetCategoriesQuery();

  const {
    data: products = [],
    isLoading: isProductsLoading,
    isError: isProductsError,
    refetch: refetchProducts,
  } = useGetProductsQuery(filterParams);

  const handleFilterChange = (newParams: Partial<ProductQueryParams>) => {
    setFilterParams((prev) => {
      const updated = { ...prev, ...newParams };
      // Sync back to URL
      const sp = new URLSearchParams();
      if (updated.category) sp.set('category', updated.category.toString());
      if (updated.search) sp.set('search', updated.search);
      if (updated.ordering) sp.set('ordering', updated.ordering);
      setSearchParams(sp, { replace: true });
      return updated;
    });
  };

  const handleSelectCategory = (categoryId: number | null) => {
    handleFilterChange({ category: categoryId || undefined });
  };

  const handleResetFilters = () => {
    setFilterParams({ ordering: '-created_at' });
    setSearchParams(new URLSearchParams(), { replace: true });
  };

  return (
    <div className="space-y-6">
      {/* Header and Title */}
      <div>
        <h1 className="text-3xl font-extrabold text-gray-900 tracking-tight">
          Product Catalog
        </h1>
        <p className="text-sm text-gray-500 mt-1">
          Explore our complete selection of quality items and collections
        </p>
      </div>

      {/* Category Pills Navigation */}
      <CategoryNav
        categories={categories}
        selectedCategoryId={filterParams.category || null}
        onSelectCategory={handleSelectCategory}
        isLoading={isCategoriesLoading}
      />

      {/* Filters & Sorting */}
      <CatalogFilters
        params={filterParams}
        onChange={handleFilterChange}
        onReset={handleResetFilters}
      />

      {/* Product Grid Results */}
      <ProductGrid
        products={products}
        isLoading={isProductsLoading}
        isError={isProductsError}
        onRetry={refetchProducts}
      />
    </div>
  );
};
