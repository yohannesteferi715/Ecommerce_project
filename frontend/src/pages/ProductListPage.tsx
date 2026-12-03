import React, { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ChevronLeft, ChevronRight, AlertCircle, RefreshCw } from 'lucide-react';
import {
  useGetCategoriesQuery,
  useGetProductsQuery,
} from '@/services/catalogApi';
import type { ProductQueryParams } from '@/types/catalog';
import { CategoryNav } from '@/components/catalog/CategoryNav';
import { CatalogFilters } from '@/components/catalog/CatalogFilters';
import { ProductGrid } from '@/components/catalog/ProductGrid';
import { Button } from '@/components/ui/Button';

export const ProductListPage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();

  // Read initial query params from URL
  const categoryParam = searchParams.get('category');
  const searchParam = searchParams.get('search');
  const onSaleParam = searchParams.get('on_sale') as 'true' | 'false' | null;
  const orderingParam = searchParams.get('ordering') as ProductQueryParams['ordering'];
  const pageParam = searchParams.get('page');
  const initialPage = Math.max(1, parseInt(pageParam || '1', 10) || 1);

  const [filterParams, setFilterParams] = useState<ProductQueryParams>({
    category: categoryParam ? parseInt(categoryParam, 10) : undefined,
    search: searchParam || undefined,
    ordering: orderingParam || '-created_at',
    on_sale: onSaleParam || undefined,
    page: initialPage,
  });

  // Keep state synchronized with URL search params changes (e.g. browser navigation)
  useEffect(() => {
    const cat = searchParams.get('category');
    const q = searchParams.get('search');
    const sale = searchParams.get('on_sale') as 'true' | 'false' | null;
    const ord = searchParams.get('ordering') as ProductQueryParams['ordering'];
    const p = searchParams.get('page');
    const pageNum = Math.max(1, parseInt(p || '1', 10) || 1);

    setFilterParams((prev) => ({
      ...prev,
      category: cat ? parseInt(cat, 10) : undefined,
      search: q || undefined,
      on_sale: sale || undefined,
      ordering: ord || prev.ordering || '-created_at',
      page: pageNum,
    }));
  }, [searchParams]);

  const {
    data: categories = [],
    isLoading: isCategoriesLoading,
  } = useGetCategoriesQuery();

  const {
    data: paginatedData,
    isLoading: isProductsLoading,
    isFetching: isProductsFetching,
    isError: isProductsError,
    refetch: refetchProducts,
  } = useGetProductsQuery(filterParams);

  // Pagination & Catalog state
  const products = paginatedData?.results || [];
  const totalProducts = paginatedData?.count || 0;
  const currentPage = filterParams.page || 1;
  const pageSize = 12;
  const totalPages = Math.max(1, Math.ceil(totalProducts / pageSize));
  const loading = isProductsLoading || isProductsFetching;
  const error = isProductsError;

  // Filter change resets pagination to page 1 while preserving other active filters
  const handleFilterChange = (newParams: Partial<ProductQueryParams>) => {
    const updated: ProductQueryParams = {
      ...filterParams,
      ...newParams,
      page: 1, // Always reset to page 1 on filter, search, or ordering change
    };
    setFilterParams(updated);

    // Sync back to URL search params
    const sp = new URLSearchParams();
    if (updated.category) sp.set('category', updated.category.toString());
    if (updated.search) sp.set('search', updated.search);
    if (updated.ordering) sp.set('ordering', updated.ordering);
    if (updated.on_sale) sp.set('on_sale', updated.on_sale);
    setSearchParams(sp, { replace: true });
  };

  // Page navigation preserves currently selected filters, search, and sorting
  const handlePageChange = (newPage: number) => {
    if (newPage < 1 || (totalPages > 0 && newPage > totalPages) || newPage === currentPage) {
      return;
    }

    const updated = { ...filterParams, page: newPage };
    setFilterParams(updated);

    const sp = new URLSearchParams();
    if (updated.category) sp.set('category', updated.category.toString());
    if (updated.search) sp.set('search', updated.search);
    if (updated.ordering) sp.set('ordering', updated.ordering);
    if (updated.on_sale) sp.set('on_sale', updated.on_sale);
    if (newPage > 1) {
      sp.set('page', newPage.toString());
    }
    setSearchParams(sp);

    // Smooth scroll to top of catalog
    if (typeof window !== 'undefined' && typeof window.scrollTo === 'function') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleSelectCategory = (categoryId: number | null) => {
    handleFilterChange({ category: categoryId || undefined });
  };

  const handleResetFilters = () => {
    setFilterParams({ ordering: '-created_at', page: 1 });
    setSearchParams(new URLSearchParams(), { replace: true });
  };

  // Helper to construct pagination page button range with ellipses
  const getPageNumbers = (): (number | 'ellipsis')[] => {
    if (totalPages <= 7) {
      return Array.from({ length: totalPages }, (_, i) => i + 1);
    }
    if (currentPage <= 4) {
      return [1, 2, 3, 4, 5, 'ellipsis', totalPages];
    }
    if (currentPage >= totalPages - 3) {
      return [1, 'ellipsis', totalPages - 4, totalPages - 3, totalPages - 2, totalPages - 1, totalPages];
    }
    return [1, 'ellipsis', currentPage - 1, currentPage, currentPage + 1, 'ellipsis', totalPages];
  };

  const startItem = totalProducts > 0 ? (currentPage - 1) * pageSize + 1 : 0;
  const endItem = Math.min(currentPage * pageSize, totalProducts);

  return (
    <div className="space-y-6">
      {/* Header and Title */}
      <div>
        <h1 className="text-3xl font-extrabold text-gray-900 dark:text-slate-100 tracking-tight">
          Product Catalog
        </h1>
        <p className="text-sm text-gray-500 dark:text-slate-400 mt-1">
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

      {/* Invalid Page / Out of Bounds Notice */}
      {error && currentPage > 1 && (
        <div className="p-4 bg-amber-50 border border-amber-200 rounded-xl flex flex-col sm:flex-row items-center justify-between gap-3 text-amber-800 text-sm">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-5 h-5 text-amber-600 flex-shrink-0" />
            <span>
              Page {currentPage} could not be found or has no matching items.
            </span>
          </div>
          <Button
            size="sm"
            variant="outline"
            className="border-amber-300 hover:bg-amber-100 text-amber-900"
            onClick={() => handlePageChange(1)}
          >
            <RefreshCw className="w-3.5 h-3.5 mr-1.5" /> Return to Page 1
          </Button>
        </div>
      )}

      {/* Product Grid Results */}
      <ProductGrid
        products={products}
        isLoading={loading}
        isError={error && currentPage === 1}
        onRetry={refetchProducts}
      />

      {/* Pagination Bar */}
      {!error && totalProducts > 0 && (
        <div
          data-testid="pagination-controls"
          className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-6 border-t border-gray-200 dark:border-slate-800"
        >
          {/* Summary Indicator */}
          <div className="text-sm text-gray-600 dark:text-slate-400">
            Showing <span className="font-semibold text-gray-900 dark:text-slate-100">{startItem}</span> to{' '}
            <span className="font-semibold text-gray-900 dark:text-slate-100">{endItem}</span> of{' '}
            <span className="font-semibold text-gray-900 dark:text-slate-100">{totalProducts}</span> products
            {totalPages > 1 && (
              <span className="text-gray-400 dark:text-slate-500 ml-1.5">
                (Page {currentPage} of {totalPages})
              </span>
            )}
          </div>

          {/* Navigation Controls */}
          {totalPages > 1 && (
            <nav
              aria-label="Pagination Navigation"
              className="inline-flex flex-wrap items-center justify-center gap-1 max-w-full rounded-xl bg-white dark:bg-slate-900 p-1 shadow-2xs border border-gray-200 dark:border-slate-800"
            >
              {/* Previous Button */}
              <button
                type="button"
                data-testid="pagination-prev"
                onClick={() => handlePageChange(currentPage - 1)}
                disabled={currentPage <= 1 || loading}
                aria-label="Previous Page"
                className="inline-flex items-center gap-1 px-2.5 sm:px-3 py-2 rounded-lg text-xs sm:text-sm font-medium transition-colors disabled:opacity-40 disabled:cursor-not-allowed hover:bg-gray-100 dark:hover:bg-slate-800 text-gray-700 dark:text-slate-300"
              >
                <ChevronLeft className="w-4 h-4" />
                <span className="hidden sm:inline">Previous</span>
              </button>

              {/* Page Numbers */}
              <div className="flex flex-wrap items-center justify-center gap-1">
                {getPageNumbers().map((pageItem, idx) => {
                  if (pageItem === 'ellipsis') {
                    return (
                      <span
                        key={`ellipsis-${idx}`}
                        className="px-2 py-1 text-xs text-gray-400 select-none"
                      >
                        …
                      </span>
                    );
                  }

                  const isCurrent = pageItem === currentPage;
                  return (
                    <button
                      key={pageItem}
                      type="button"
                      data-testid={`pagination-page-${pageItem}`}
                      onClick={() => handlePageChange(pageItem)}
                      disabled={loading}
                      aria-current={isCurrent ? 'page' : undefined}
                      aria-label={`Page ${pageItem}`}
                      className={`min-w-[36px] h-9 px-2.5 rounded-lg text-xs sm:text-sm font-semibold transition-all ${
                        isCurrent
                          ? 'bg-brand-600 text-white shadow-xs'
                          : 'text-gray-700 dark:text-slate-300 hover:bg-gray-100 dark:hover:bg-slate-800'
                      } ${loading ? 'opacity-70 cursor-not-allowed' : ''}`}
                    >
                      {pageItem}
                    </button>
                  );
                })}
              </div>

              {/* Next Button */}
              <button
                type="button"
                data-testid="pagination-next"
                onClick={() => handlePageChange(currentPage + 1)}
                disabled={currentPage >= totalPages || loading}
                aria-label="Next Page"
                className="inline-flex items-center gap-1 px-3 py-2 rounded-lg text-xs sm:text-sm font-medium transition-colors disabled:opacity-40 disabled:cursor-not-allowed hover:bg-gray-100 dark:hover:bg-slate-800 text-gray-700 dark:text-slate-300"
              >
                <span className="hidden sm:inline">Next</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            </nav>
          )}
        </div>
      )}
    </div>
  );
};
