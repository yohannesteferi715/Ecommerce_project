import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  Calendar,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Flame,
  Percent,
  Search,
  Sparkles,
  Tag,
  X,
  Zap,
} from 'lucide-react';
import {
  useGetDealByIdQuery,
  useGetDealsQuery,
  useGetProductsQuery,
} from '@/services/catalogApi';
import { useAddItemMutation } from '@/services/cartApi';
import { DealItemCard } from '@/components/deals/DealItemCard';
import { ProductCard } from '@/components/catalog/ProductCard';
import { Button } from '@/components/ui/Button';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import type { Deal } from '@/types/deals';

const QUICK_SEARCH_CHIPS = [
  'Habesha Kemis',
  'iPhone',
  'Sony',
  'Honey',
  'Leather',
  'Jebena',
];

function formatShortDate(isoString: string): string {
  try {
    return new Date(isoString).toLocaleDateString(undefined, {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  } catch {
    return isoString;
  }
}

function getTimeBadgeText(startIso: string, endIso: string, status: string): string {
  const now = Date.now();
  const target = status === 'SCHEDULED' ? new Date(startIso).getTime() : new Date(endIso).getTime();
  const diffMs = target - now;
  if (!Number.isFinite(diffMs) || diffMs <= 0) {
    return status === 'SCHEDULED' ? 'Starting soon' : 'Ending soon';
  }
  const days = Math.floor(diffMs / (1000 * 60 * 60 * 24));
  const hours = Math.floor((diffMs % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
  if (days > 0) {
    return status === 'SCHEDULED' ? `Starts in ${days}d` : `${days}d ${hours}h left`;
  }
  return status === 'SCHEDULED' ? `Starts in ${Math.max(1, hours)}h` : `${Math.max(1, hours)}h left`;
}

interface DealCampaignSectionProps {
  deal: Deal;
  isSearchActive: boolean;
  onAddToCart: (variantId: number, productName: string) => void;
  isAddingToCart: boolean;
  recentlyAddedVariantId: number | null;
}

const DealCampaignSection: React.FC<DealCampaignSectionProps> = ({
  deal,
  isSearchActive,
  onAddToCart,
  isAddingToCart,
  recentlyAddedVariantId,
}) => {
  const [expanded, setExpanded] = useState(false);

  // Lazy-load all deal items only when the user expands a campaign beyond the sample slice
  const { data: fullDeal, isFetching: isExpanding } = useGetDealByIdQuery(deal.id, {
    skip: !expanded,
  });

  const initialItems = deal.sample_items || deal.items || [];
  const displayedItems = expanded && fullDeal?.items ? fullDeal.items : initialItems;
  const canExpandMore = !isSearchActive && deal.item_count > initialItems.length;
  const isLive = deal.dynamic_status === 'ACTIVE';

  const maxDiscountPct = useMemo(() => {
    const pcts = displayedItems.map((it) => Math.round(it.discount_percentage || 0));
    return pcts.length > 0 ? Math.max(...pcts) : 0;
  }, [displayedItems]);

  const cardSurfaceClass = deal.is_featured
    ? 'border-amber-200/90 dark:border-amber-700/40 shadow-md shadow-amber-500/5'
    : 'border-slate-200 dark:border-slate-800 shadow-sm';

  const headerTintClass = deal.is_featured
    ? 'bg-gradient-to-r from-amber-50/90 via-rose-50/50 to-white dark:from-amber-950/25 dark:via-rose-950/20 dark:to-slate-900'
    : isLive
    ? 'bg-gradient-to-r from-slate-50 via-purple-50/35 to-white dark:from-slate-800/70 dark:via-purple-950/20 dark:to-slate-900'
    : 'bg-gradient-to-r from-indigo-50/70 via-slate-50 to-white dark:from-indigo-950/30 dark:via-slate-900 dark:to-slate-900';

  return (
    <article
      className={`rounded-3xl bg-white dark:bg-slate-900 border overflow-hidden transition-all duration-200 hover:shadow-lg ${cardSurfaceClass}`}
    >
      {/* Campaign Accent Strip */}
      <div
        className={`h-1.5 w-full ${
          deal.is_featured
            ? 'bg-gradient-to-r from-amber-500 via-rose-500 to-brand-600'
            : isLive
            ? 'bg-gradient-to-r from-emerald-500 via-teal-500 to-indigo-500'
            : 'bg-gradient-to-r from-indigo-500 via-violet-500 to-purple-500'
        }`}
      />

      {/* Campaign Header */}
      <div className={`p-5 sm:p-8 border-b border-slate-100 dark:border-slate-800 ${headerTintClass}`}>
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-2 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              {deal.is_featured && (
                <span className="inline-flex items-center gap-1 text-[11px] font-extrabold uppercase tracking-wide px-2.5 py-1 rounded-full bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border border-amber-300/70 dark:border-amber-700/50">
                  <Sparkles className="w-3 h-3 text-amber-600 dark:text-amber-400" />
                  Featured Event
                </span>
              )}
              <span
                className={`inline-flex items-center gap-1.5 text-[11px] font-bold px-2.5 py-1 rounded-full border ${
                  isLive
                    ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800/60'
                    : 'bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 border-indigo-200 dark:border-indigo-800/60'
                }`}
              >
                <span
                  className={`w-1.5 h-1.5 rounded-full ${
                    isLive ? 'bg-emerald-500 animate-pulse' : 'bg-indigo-500'
                  }`}
                />
                {isLive ? 'Live Now' : 'Upcoming Drop'}
              </span>
              {maxDiscountPct > 0 && (
                <span className="inline-flex items-center gap-1 text-[11px] font-extrabold px-2.5 py-1 rounded-full bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800/60">
                  <Percent className="w-3 h-3" />
                  Up to {maxDiscountPct}% OFF
                </span>
              )}
            </div>

            <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-slate-100 break-words">
              {deal.name}
            </h2>
            {deal.description && (
              <p className="text-sm text-slate-600 dark:text-slate-400 max-w-2xl leading-relaxed">
                {deal.description}
              </p>
            )}
          </div>

          {/* Campaign Schedule & Time Remaining */}
          <div className="flex flex-wrap sm:flex-nowrap items-center gap-2.5 self-start lg:self-auto">
            <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-2xl bg-slate-900 dark:bg-slate-800 text-white text-xs font-bold shadow-sm">
              <Zap className="w-3.5 h-3.5 text-amber-400 fill-current" />
              <span>{getTimeBadgeText(deal.start_date, deal.end_date, deal.dynamic_status)}</span>
            </div>
            <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs text-slate-600 dark:text-slate-300 shadow-2xs">
              <Calendar className="w-3.5 h-3.5 text-brand-600 dark:text-brand-400 flex-shrink-0" />
              <span>
                {formatShortDate(deal.start_date)} – {formatShortDate(deal.end_date)}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Campaign Items Grid */}
      <div className="p-5 sm:p-8 space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
          {displayedItems.map((item) => (
            <DealItemCard
              key={item.id}
              item={item}
              dealStatus={deal.dynamic_status}
              onAddToCart={() => onAddToCart(item.variant.id, item.variant.product_name)}
              isAddingToCart={isAddingToCart}
              justAdded={recentlyAddedVariantId === item.variant.id}
            />
          ))}
        </div>

        {canExpandMore && (
          <div className="flex justify-center pt-1">
            <button
              type="button"
              onClick={() => setExpanded((prev) => !prev)}
              disabled={isExpanding}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-100 transition-colors"
            >
              {isExpanding ? (
                <>
                  <LoadingSpinner size="sm" />
                  <span>Loading all {deal.item_count} deals...</span>
                </>
              ) : expanded ? (
                <>
                  <ChevronUp className="w-4 h-4" />
                  <span>Show fewer items</span>
                </>
              ) : (
                <>
                  <ChevronDown className="w-4 h-4" />
                  <span>View all {deal.item_count} deals in this campaign</span>
                </>
              )}
            </button>
          </div>
        )}
      </div>
    </article>
  );
};

export const DealsPage: React.FC = () => {
  const [activeTab, setActiveTab] = useState<'active' | 'upcoming'>('active');
  const [searchInput, setSearchInput] = useState('');
  const [submittedSearch, setSubmittedSearch] = useState('');
  const [cartSuccessMessage, setCartSuccessMessage] = useState<string | null>(null);
  const [recentlyAddedVariantId, setRecentlyAddedVariantId] = useState<number | null>(null);

  useEffect(() => {
    const trimmed = searchInput.trim();
    if (trimmed === submittedSearch) {
      return;
    }
    const timer = window.setTimeout(() => {
      setSubmittedSearch(trimmed);
    }, 350);
    return () => window.clearTimeout(timer);
  }, [searchInput, submittedSearch]);

  const {
    data: dealsData,
    isLoading: isDealsLoading,
    isFetching: isDealsFetching,
    isError: isDealsError,
  } = useGetDealsQuery({
    upcoming: activeTab === 'upcoming',
    search: submittedSearch || undefined,
  });

  const { data: onSaleData, isLoading: isOnSaleLoading } = useGetProductsQuery({
    on_sale: 'true',
    ordering: '-sales_count',
    page_size: 8,
  });

  const [addItem, { isLoading: isAddingToCart }] = useAddItemMutation();

  const deals = dealsData?.results || [];
  const onSaleProducts = onSaleData?.results || [];
  const onSaleTotal = onSaleData?.count || onSaleProducts.length;
  const totalDealItems = deals.reduce((acc, d) => acc + (d.item_count || 0), 0);

  const handleAddToCart = async (variantId: number, productName: string) => {
    try {
      await addItem({ variant_id: variantId, quantity: 1 }).unwrap();
      setRecentlyAddedVariantId(variantId);
      setCartSuccessMessage(`Added ${productName} to your cart at the Deal Sale price!`);
      window.setTimeout(() => {
        setCartSuccessMessage(null);
        setRecentlyAddedVariantId((prev) => (prev === variantId ? null : prev));
      }, 3000);
    } catch {
      // Handled gracefully if network/auth error occurs
    }
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = searchInput.trim();
    setSearchInput(trimmed);
    setSubmittedSearch(trimmed);
  };

  const handleClearSearch = () => {
    setSearchInput('');
    setSubmittedSearch('');
  };

  const handleQuickChipClick = (term: string) => {
    setSearchInput(term);
    setSubmittedSearch(term);
  };

  const handleSearchInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const nextValue = e.target.value;
    setSearchInput(nextValue);
    if (!nextValue.trim() && submittedSearch) {
      setSubmittedSearch('');
    }
  };

  return (
    <div className="space-y-10 pb-16 min-w-0">
      {/* Hero Banner */}
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-slate-950 via-purple-950 to-rose-950 text-white p-5 sm:p-10 lg:p-12 shadow-2xl border border-purple-800/40">
        {/* Decorative ambient glow layers */}
        <div className="absolute -top-24 -right-24 w-96 h-96 bg-rose-500/20 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute -bottom-24 left-1/4 w-96 h-96 bg-indigo-500/20 rounded-full blur-3xl pointer-events-none" />

        <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-7 space-y-5 min-w-0">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[10.5px] sm:text-xs font-extrabold tracking-wide uppercase bg-rose-500/20 text-rose-200 border border-rose-400/30">
              <Flame className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-rose-400 fill-current shrink-0" />
              <span>Exclusive Promotional Campaigns</span>
            </div>

            <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-white leading-tight">
              Flash Deals &amp; Special Sales
            </h1>

            <p className="text-slate-200/90 text-sm sm:text-lg max-w-2xl leading-relaxed">
              Verified price drops across Ethiopian handcrafted heritage, flagship tech gadgets,
              and pantry favorites—automatically overriding standard markdowns with guaranteed savings.
            </p>

            {/* Search form */}
            <form
              onSubmit={handleSearchSubmit}
              role="search"
              className="pt-1 flex flex-col sm:flex-row sm:items-center gap-2.5 max-w-xl"
            >
              <div className="relative flex-1 min-w-0">
                <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-300 pointer-events-none" />
                <input
                  type="text"
                  value={searchInput}
                  onChange={handleSearchInputChange}
                  placeholder="Search deals by campaign, product, or SKU..."
                  aria-label="Search deals by campaign, product, or SKU"
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-white/15 backdrop-blur-md border border-white/25 text-white placeholder-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-rose-400 focus:border-transparent"
                />
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="submit"
                  className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl text-sm font-semibold bg-rose-500 hover:bg-rose-600 text-white shadow-md transition-colors focus:outline-none focus:ring-2 focus:ring-rose-300"
                >
                  <Search className="w-4 h-4" />
                  <span>Search</span>
                </button>
                <button
                  type="button"
                  onClick={handleClearSearch}
                  disabled={!searchInput && !submittedSearch}
                  className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl text-sm font-semibold bg-white/15 hover:bg-white/25 text-white border border-white/30 backdrop-blur-md transition-colors focus:outline-none focus:ring-2 focus:ring-white/60 disabled:opacity-45 disabled:cursor-not-allowed"
                >
                  <X className="w-4 h-4" />
                  <span>Clear</span>
                </button>
              </div>
            </form>

            {/* Quick Search Chips */}
            <div className="flex flex-wrap items-center gap-2 pt-0.5">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-300/80">
                Quick filters:
              </span>
              {QUICK_SEARCH_CHIPS.map((chip) => {
                const isSelected = submittedSearch.toLowerCase() === chip.toLowerCase();
                return (
                  <button
                    key={chip}
                    type="button"
                    onClick={() => handleQuickChipClick(chip)}
                    className={`px-3 py-1 rounded-full text-xs font-semibold transition-all border ${
                      isSelected
                        ? 'bg-rose-500 text-white border-rose-400 shadow-sm'
                        : 'bg-white/10 hover:bg-white/20 text-slate-100 border-white/15'
                    }`}
                  >
                    {chip}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Right-side Promo Highlight Metrics */}
          <div className="lg:col-span-5 grid grid-cols-2 gap-2.5 sm:gap-4">
            <div className="p-3.5 sm:p-4 rounded-2xl bg-white/10 backdrop-blur-md border border-white/15 space-y-1 min-w-0">
              <div className="flex items-center gap-1.5 sm:gap-2 text-rose-300 text-[10.5px] sm:text-xs font-bold uppercase tracking-wider leading-tight">
                <Flame className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
                <span>Campaigns</span>
              </div>
              <p className="text-xl sm:text-3xl font-black text-white">{deals.length}</p>
              <p className="text-[11px] sm:text-xs text-slate-300">
                {activeTab === 'active' ? 'Live right now' : 'Active & upcoming'}
              </p>
            </div>

            <div className="p-3.5 sm:p-4 rounded-2xl bg-white/10 backdrop-blur-md border border-white/15 space-y-1 min-w-0">
              <div className="flex items-center gap-1.5 sm:gap-2 text-amber-300 text-[10.5px] sm:text-xs font-bold uppercase tracking-wider leading-tight">
                <Zap className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
                <span>Flash Items</span>
              </div>
              <p className="text-xl sm:text-3xl font-black text-white">{totalDealItems}</p>
              <p className="text-[11px] sm:text-xs text-slate-300">Quota-protected deals</p>
            </div>

            <div className="p-3.5 sm:p-4 rounded-2xl bg-white/10 backdrop-blur-md border border-white/15 space-y-1 min-w-0">
              <div className="flex items-center gap-1.5 sm:gap-2 text-emerald-300 text-[10.5px] sm:text-xs font-bold uppercase tracking-wider leading-tight">
                <Percent className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
                <span>On-Sale Catalog</span>
              </div>
              <p className="text-xl sm:text-3xl font-black text-white">{onSaleTotal}+</p>
              <p className="text-[11px] sm:text-xs text-slate-300">Storewide markdowns</p>
            </div>

            <div className="p-3.5 sm:p-4 rounded-2xl bg-white/10 backdrop-blur-md border border-white/15 space-y-1 min-w-0">
              <div className="flex items-center gap-1.5 sm:gap-2 text-indigo-300 text-[10.5px] sm:text-xs font-bold uppercase tracking-wider leading-tight">
                <Sparkles className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
                <span>Price Promise</span>
              </div>
              <p className="text-lg sm:text-xl font-black text-white leading-tight pt-1">
                Verified ETB
              </p>
              <p className="text-[11px] sm:text-xs text-slate-300">Deal priority locked</p>
            </div>
          </div>
        </div>
      </section>

      {/* Cart Feedback Toast */}
      {cartSuccessMessage && (
        <div className="fixed bottom-20 sm:bottom-6 left-4 right-4 sm:left-auto sm:right-6 z-50 flex flex-wrap items-center gap-3 px-4 sm:px-5 py-3.5 rounded-2xl bg-slate-900 text-white shadow-2xl border border-slate-700 animate-slide-up max-w-md">
          <CheckCircle2 className="w-5 h-5 text-emerald-400 flex-shrink-0" />
          <span className="text-sm font-medium">{cartSuccessMessage}</span>
          <Link
            to="/cart"
            className="ml-2 text-xs font-bold text-rose-400 hover:text-rose-300 underline"
          >
            View Cart
          </Link>
        </div>
      )}

      {/* Segmented Filter Control */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
        <div className="inline-flex flex-wrap sm:flex-nowrap max-w-full p-1 bg-slate-100 dark:bg-slate-800 rounded-2xl border border-slate-200/80 dark:border-slate-700">
          <button
            type="button"
            onClick={() => setActiveTab('active')}
            className={`flex items-center gap-2 px-3.5 sm:px-5 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-all ${
              activeTab === 'active'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Flame className="w-4 h-4 text-rose-500" />
            <span>Active Deals</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('upcoming')}
            className={`flex items-center gap-2 px-3.5 sm:px-5 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-all ${
              activeTab === 'upcoming'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Clock className="w-4 h-4 text-indigo-500" />
            <span>Upcoming Deals</span>
          </button>
        </div>

        <Link
          to="/products?on_sale=true"
          className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-rose-600 dark:text-rose-400 hover:underline"
        >
          <Tag className="w-4 h-4" />
          <span>Browse All Storewide Markdowns ({onSaleTotal})</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </Link>
      </div>

      {/* Active Search Summary */}
      {submittedSearch && !isDealsLoading && !isDealsError && (
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 rounded-2xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-sm text-slate-700 dark:text-slate-300">
          <div className="flex items-center gap-2 min-w-0">
            <Search className="w-4 h-4 text-rose-500 flex-shrink-0" />
            <span className="break-words">
              Showing {deals.length} {deals.length === 1 ? 'campaign' : 'campaigns'} matching{' '}
              <span className="font-semibold text-slate-900 dark:text-white">&ldquo;{submittedSearch}&rdquo;</span>
            </span>
            {isDealsFetching && <LoadingSpinner size="sm" />}
          </div>
          <button
            type="button"
            onClick={handleClearSearch}
            className="text-xs font-semibold text-rose-600 dark:text-rose-400 hover:underline shrink-0"
          >
            Reset filter
          </button>
        </div>
      )}

      {/* Loading State */}
      {(isDealsLoading || (isDealsFetching && deals.length === 0)) && (
        <div className="py-20 flex flex-col items-center justify-center gap-3 text-slate-500 dark:text-slate-400">
          <LoadingSpinner size="lg" />
          <p className="text-sm font-medium">Loading promotional campaigns...</p>
        </div>
      )}

      {/* Error State */}
      {isDealsError && (
        <div className="p-8 rounded-2xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900/50 text-center space-y-3">
          <AlertCircle className="w-8 h-8 text-rose-600 dark:text-rose-400 mx-auto" />
          <h3 className="text-lg font-bold text-rose-900 dark:text-rose-200">Failed to load deals</h3>
          <p className="text-sm text-rose-700 dark:text-rose-300">
            We couldn&apos;t retrieve the promotional campaigns. Please try again later.
          </p>
        </div>
      )}

      {/* Empty State */}
      {!isDealsLoading && !isDealsFetching && !isDealsError && deals.length === 0 && (
        <div className="py-20 text-center space-y-4 rounded-3xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-8">
          <Tag className="w-12 h-12 text-slate-400 mx-auto" />
          <h3 className="text-lg font-bold text-slate-800 dark:text-slate-100">
            {submittedSearch
              ? `No deals matching "${submittedSearch}"`
              : activeTab === 'active'
              ? 'No active deals at this moment'
              : 'No upcoming deals scheduled'}
          </h3>
          <p className="text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto">
            {submittedSearch
              ? 'Try another campaign title, product name, or reset your search filter to see all available deals.'
              : activeTab === 'active'
              ? 'Check back soon or explore our upcoming campaigns to prepare for upcoming price drops.'
              : 'New promotional events are added regularly. Check back soon!'}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3">
            {submittedSearch && (
              <Button variant="outline" size="md" onClick={handleClearSearch}>
                Clear Search
              </Button>
            )}
            <Link to="/products">
              <Button variant="primary" size="md">
                Browse All Products
              </Button>
            </Link>
          </div>
        </div>
      )}

      {/* Deals Listing */}
      {!isDealsLoading && deals.length > 0 && (
        <div className="space-y-10">
          {deals.map((deal) => (
            <DealCampaignSection
              key={deal.id}
              deal={deal}
              isSearchActive={Boolean(submittedSearch)}
              onAddToCart={handleAddToCart}
              isAddingToCart={isAddingToCart}
              recentlyAddedVariantId={recentlyAddedVariantId}
            />
          ))}
        </div>
      )}

      {/* Storewide On-Sale Discounts Showcase */}
      {!submittedSearch && (isOnSaleLoading || onSaleProducts.length > 0) && (
        <section className="pt-4 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-t border-slate-200 dark:border-slate-800 pt-8">
            <div className="space-y-1">
              <span className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-rose-600 dark:text-rose-400">
                <Percent className="w-3.5 h-3.5" />
                Storewide Markdowns
              </span>
              <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-slate-100">
                More Discounted Picks Across the Store
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-400">
                Verified markdown pricing active storewide across top-selling departments.
              </p>
            </div>
            <Link to="/products?on_sale=true" className="shrink-0">
              <Button variant="primary" size="md" className="rounded-xl">
                <span>View All {onSaleTotal} Discounts</span>
                <ArrowRight className="w-4 h-4" />
              </Button>
            </Link>
          </div>

          {isOnSaleLoading ? (
            <div className="py-12 flex justify-center">
              <LoadingSpinner size="lg" />
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
              {onSaleProducts.slice(0, 8).map((product) => (
                <ProductCard key={product.id} product={product} />
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
};
