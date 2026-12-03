import React from 'react';
import { Search, SlidersHorizontal, X } from 'lucide-react';
import type { ProductQueryParams } from '@/types/catalog';
import { Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';

interface CatalogFiltersProps {
  params: ProductQueryParams;
  onChange: (newParams: Partial<ProductQueryParams>) => void;
  onReset: () => void;
}

export const CatalogFilters: React.FC<CatalogFiltersProps> = ({
  params,
  onChange,
  onReset,
}) => {
  const [showAdvanced, setShowAdvanced] = React.useState(false);

  const handleSearchChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    onChange({ search: e.target.value || undefined });
  };

  const handleOrderingChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const val = e.target.value;
    onChange({
      ordering: (val || undefined) as ProductQueryParams['ordering'],
    });
  };

  const handleMinPriceChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    onChange({ min_price: val ? parseFloat(val) : undefined });
  };

  const handleMaxPriceChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    onChange({ max_price: val ? parseFloat(val) : undefined });
  };

  const hasActiveFilters = Boolean(
    params.search ||
      params.min_price ||
      params.max_price ||
      params.on_sale ||
      params.in_stock ||
      params.ordering
  );

  return (
    <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-gray-200 dark:border-slate-800 shadow-sm space-y-4">
      {/* Primary search and sort bar */}
      <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
        {/* Search */}
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-gray-400 dark:text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search products by title, category, description..."
            value={params.search || ''}
            onChange={handleSearchChange}
            className="w-full pl-9 pr-8 py-2 text-sm border border-gray-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 placeholder-gray-400 dark:placeholder-slate-500 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-500 focus:border-brand-500"
          />
          {params.search && (
            <button
              type="button"
              onClick={() => onChange({ search: undefined })}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 dark:text-slate-500 hover:text-gray-600 dark:hover:text-slate-300"
              aria-label="Clear search"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Sort & Filter Toggle */}
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={params.ordering || '-created_at'}
            onChange={handleOrderingChange}
            aria-label="Sort products by"
            className="flex-1 min-w-[130px] sm:flex-initial text-sm border border-gray-300 dark:border-slate-700 rounded-lg px-3 py-2 bg-white dark:bg-slate-800 text-gray-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-brand-500"
          >
            <option value="-created_at">Newest First</option>
            <option value="created_at">Oldest First</option>
            <option value="-sales_count">Best Selling</option>
            <option value="-views_count">Most Popular</option>
          </select>

          <Button
            variant={showAdvanced ? 'primary' : 'outline'}
            size="md"
            onClick={() => setShowAdvanced(!showAdvanced)}
            className="flex items-center gap-1.5 shrink-0"
          >
            <SlidersHorizontal className="w-4 h-4" />
            <span>Filters</span>
          </Button>

          {hasActiveFilters && (
            <Button variant="ghost" size="sm" onClick={onReset} className="text-xs text-gray-500 dark:text-slate-400 shrink-0">
              Clear All
            </Button>
          )}
        </div>
      </div>

      {/* Advanced expandable filter options */}
      {showAdvanced && (
        <div className="pt-3 border-t border-gray-100 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-3 gap-4">
          {/* Price Range */}
          <div className="min-w-0">
            <label className="block text-xs font-medium text-gray-700 dark:text-slate-300 mb-1">
              Price Range (ETB)
            </label>
            <div className="flex items-center gap-2">
              <Input
                type="number"
                placeholder="Min"
                min="0"
                step="0.01"
                value={params.min_price !== undefined ? params.min_price : ''}
                onChange={handleMinPriceChange}
                className="py-1.5 text-xs min-w-0"
              />
              <span className="text-gray-400 shrink-0">–</span>
              <Input
                type="number"
                placeholder="Max"
                min="0"
                step="0.01"
                value={params.max_price !== undefined ? params.max_price : ''}
                onChange={handleMaxPriceChange}
                className="py-1.5 text-xs min-w-0"
              />
            </div>
          </div>

          {/* Availability & Deals Toggles */}
          <div className="sm:col-span-2 flex flex-wrap items-center gap-4 sm:gap-6 pt-1 sm:pt-5">
            <label className="flex items-center gap-2 text-sm text-gray-700 dark:text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={params.in_stock === 'true'}
                onChange={(e) =>
                  onChange({ in_stock: e.target.checked ? 'true' : undefined })
                }
                className="w-4 h-4 text-brand-600 rounded border-gray-300 dark:border-slate-700 focus:ring-brand-500"
              />
              <span>In Stock Only</span>
            </label>

            <label className="flex items-center gap-2 text-sm text-gray-700 dark:text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={params.on_sale === 'true'}
                onChange={(e) =>
                  onChange({ on_sale: e.target.checked ? 'true' : undefined })
                }
                className="w-4 h-4 text-brand-600 rounded border-gray-300 dark:border-slate-700 focus:ring-brand-500"
              />
              <span>On Discount / Sale</span>
            </label>
          </div>
        </div>
      )}
    </div>
  );
};
