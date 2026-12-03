import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Flame,
  Tag,
  Clock,
  Sparkles,
  Search,
  ArrowRight,
  ShoppingBag,
  CheckCircle2,
  AlertCircle,
  Calendar,
} from 'lucide-react';
import { useGetDealsQuery } from '@/services/catalogApi';
import { useAddItemMutation } from '@/services/cartApi';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import type { DealItem } from '@/types/deals';
import { formatCurrency } from '@/utils/currency';

export const DealsPage: React.FC = () => {
  const [activeTab, setActiveTab] = useState<'active' | 'upcoming'>('active');
  const [searchQuery, setSearchQuery] = useState('');
  const [cartSuccessMessage, setCartSuccessMessage] = useState<string | null>(null);

  // Queries
  const {
    data: dealsData,
    isLoading: isDealsLoading,
    isError: isDealsError,
  } = useGetDealsQuery({
    upcoming: activeTab === 'upcoming',
    search: searchQuery || undefined,
  });

  const [addItem, { isLoading: isAddingToCart }] = useAddItemMutation();

  const deals = dealsData?.results || [];

  const handleAddToCart = async (variantId: number, productName: string) => {
    try {
      await addItem({ variant_id: variantId, quantity: 1 }).unwrap();
      setCartSuccessMessage(`Added ${productName} to your cart at the Deal Sale price!`);
      setTimeout(() => setCartSuccessMessage(null), 3500);
    } catch {
      // Handled by UI / notification
    }
  };

  const formatDate = (isoString: string) => {
    try {
      const d = new Date(isoString);
      return d.toLocaleDateString(undefined, {
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch {
      return isoString;
    }
  };

  return (
    <div className="space-y-8 pb-16">
      {/* Hero Header */}
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-purple-900 via-indigo-900 to-slate-900 text-white p-5 sm:p-10 lg:p-12 shadow-xl border border-indigo-800/40">
        <div className="relative z-10 max-w-2xl space-y-4">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full text-xs font-bold tracking-wide uppercase bg-rose-500/20 text-rose-300 border border-rose-500/30">
            <Flame className="w-4 h-4 text-rose-400 fill-current" />
            Exclusive Promotional Campaigns
          </div>
          <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-white">
            Flash Deals & Special Sales
          </h1>
          <p className="text-slate-300 text-base sm:text-lg">
            Discover verified limited-time promotions with guaranteed discounts.
            Promotional deal pricing takes priority over standard markdowns.
          </p>

          {/* Search bar inside hero */}
          <div className="pt-2 flex flex-wrap sm:flex-nowrap items-center gap-2 max-w-md">
            <div className="relative flex-1 min-w-0 w-full">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search deals by name or product..."
                className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-white/10 backdrop-blur-md border border-white/20 text-white placeholder-slate-400 text-sm focus:outline-none focus:ring-2 focus:ring-rose-400"
              />
            </div>
            {searchQuery && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => setSearchQuery('')}
                className="text-white border-white/30 hover:bg-white/10"
              >
                Clear
              </Button>
            )}
          </div>
        </div>

        {/* Decorative background glows */}
        <div className="absolute right-0 top-0 -mt-12 -mr-12 w-96 h-96 bg-rose-500/10 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute right-1/4 bottom-0 -mb-16 w-80 h-80 bg-indigo-500/20 rounded-full blur-3xl pointer-events-none" />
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

        <div className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-2">
          <span>Absolute Deal Priority</span>
          <span>•</span>
          <span>Non-Stacking Verified Pricing</span>
        </div>
      </div>

      {/* Loading State */}
      {isDealsLoading && (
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
            We couldn't retrieve the promotional campaigns. Please try again later.
          </p>
        </div>
      )}

      {/* Empty State */}
      {!isDealsLoading && !isDealsError && deals.length === 0 && (
        <div className="py-20 text-center space-y-4 rounded-3xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-8">
          <Tag className="w-12 h-12 text-slate-400 mx-auto" />
          <h3 className="text-lg font-bold text-slate-800 dark:text-slate-100">
            {activeTab === 'active'
              ? 'No active deals at this moment'
              : 'No upcoming deals scheduled'}
          </h3>
          <p className="text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto">
            {activeTab === 'active'
              ? 'Check back soon or explore our upcoming campaigns to prepare for upcoming price drops.'
              : 'New promotional events are added regularly. Check back soon!'}
          </p>
          <Link to="/products">
            <Button variant="primary" size="md">
              Browse All Products
            </Button>
          </Link>
        </div>
      )}

      {/* Deals Listing */}
      {!isDealsLoading && deals.length > 0 && (
        <div className="space-y-12">
          {deals.map((deal) => (
            <div
              key={deal.id}
              className="p-4 sm:p-8 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-6 hover:border-slate-300 dark:hover:border-slate-700 transition-colors"
            >
              {/* Campaign Header */}
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-100 dark:border-slate-800 pb-5">
                <div className="space-y-1.5">
                  <div className="flex items-center gap-2 flex-wrap">
                    {deal.is_featured && (
                      <span className="inline-flex items-center gap-1 text-[11px] font-extrabold uppercase px-2.5 py-0.5 rounded-full bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800/50">
                        <Sparkles className="w-3 h-3 text-amber-600 dark:text-amber-400" /> Featured Event
                      </span>
                    )}
                    <span
                      className={`inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-0.5 rounded-full ${
                        deal.dynamic_status === 'ACTIVE'
                          ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/50'
                          : 'bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800/50'
                      }`}
                    >
                      {deal.dynamic_status === 'ACTIVE' ? 'Live Now' : 'Upcoming'}
                    </span>
                  </div>

                  <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-slate-100">
                    {deal.name}
                  </h2>
                  {deal.description && (
                    <p className="text-sm text-slate-600 dark:text-slate-400 max-w-2xl">
                      {deal.description}
                    </p>
                  )}
                </div>

                {/* Campaign Time Window */}
                <div className="flex items-center gap-3 px-4 py-2.5 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700 text-xs sm:text-sm text-slate-700 dark:text-slate-300 self-start md:self-auto">
                  <Calendar className="w-4 h-4 text-brand-600 dark:text-brand-400 flex-shrink-0" />
                  <div>
                    <span className="font-semibold">Window: </span>
                    <span>{formatDate(deal.start_date)} – {formatDate(deal.end_date)}</span>
                  </div>
                </div>
              </div>

              {/* Campaign Items Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
                {(deal.sample_items || deal.items || []).map((item) => (
                  <DealItemCard
                    key={item.id}
                    item={item}
                    dealStatus={deal.dynamic_status}
                    onAddToCart={() => handleAddToCart(item.variant.id, item.variant.product_name)}
                    isAddingToCart={isAddingToCart}
                  />
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

interface DealItemCardProps {
  item: DealItem;
  dealStatus: string;
  onAddToCart: () => void;
  isAddingToCart: boolean;
}

const DealItemCard: React.FC<DealItemCardProps> = ({
  item,
  dealStatus,
  onAddToCart,
  isAddingToCart,
}) => {
  const { variant, deal_price, remaining_quantity, quantity_limit, discount_percentage, is_sold_out } = item;
  const regularPrice = parseFloat(variant.regular_price);
  const dealPrice = parseFloat(deal_price);

  return (
    <Card className="group flex flex-col h-full overflow-hidden border border-slate-200 dark:border-slate-800 hover:border-brand-400 dark:hover:border-brand-500 hover:shadow-lg transition-all duration-200 rounded-2xl bg-white dark:bg-slate-900">
      {/* Product Image */}
      <Link to={`/products/${variant.product_slug}`} className="relative aspect-square w-full bg-slate-50 dark:bg-slate-800 overflow-hidden block">
        {variant.image_url ? (
          <img
            src={variant.image_url}
            alt={variant.product_name}
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-slate-400 text-xs">
            No image available
          </div>
        )}

        {/* Discount Badge Overlay */}
        {discount_percentage > 0 && (
          <div className="absolute top-2.5 left-2.5">
            <span className="px-2.5 py-1 rounded-full text-xs font-black bg-rose-600 text-white shadow-md">
              -{Math.round(discount_percentage)}% OFF
            </span>
          </div>
        )}

        {is_sold_out && (
          <div className="absolute inset-0 bg-slate-900/60 backdrop-blur-[2px] flex items-center justify-center">
            <span className="px-3 py-1 rounded-full text-xs font-bold bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700 uppercase tracking-wider shadow-sm">
              Deal Quota Sold Out
            </span>
          </div>
        )}
      </Link>

      {/* Card Content */}
      <div className="p-4 flex flex-col flex-1 justify-between gap-3">
        <div>
          <Link
            to={`/products/${variant.product_slug}`}
            className="font-bold text-sm text-slate-900 dark:text-slate-100 hover:text-brand-600 dark:hover:text-brand-400 transition-colors line-clamp-2"
          >
            {variant.product_name}
          </Link>

          {/* Attributes */}
          {variant.attributes_summary && variant.attributes_summary.length > 0 && (
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 line-clamp-1">
              {variant.attributes_summary.map((a) => `${a.attribute}: ${a.value}`).join(', ')}
            </p>
          )}

          {/* Pricing Priority Display */}
          <div className="mt-2.5 flex flex-wrap items-baseline gap-2">
            <span className="text-lg sm:text-xl font-extrabold text-slate-900 dark:text-slate-100 whitespace-nowrap">
              {formatCurrency(dealPrice)}
            </span>
            {regularPrice > dealPrice && (
              <span className="text-xs font-medium text-slate-400 dark:text-slate-500 line-through whitespace-nowrap">
                {formatCurrency(regularPrice)}
              </span>
            )}
          </div>

          {/* Limited Quantity Indicator */}
          {quantity_limit !== null && (
            <div className="mt-2 space-y-1">
              <div className="flex items-center justify-between text-[11px] font-semibold text-slate-600 dark:text-slate-400">
                <span>Promotional Quota</span>
                <span>
                  {remaining_quantity !== null ? `${remaining_quantity} left` : 'Available'}
                </span>
              </div>
              <div className="w-full h-1.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                <div
                  className="h-full bg-rose-500 rounded-full transition-all"
                  style={{
                    width: `${Math.min(
                      100,
                      ((item.quantity_sold || 0) / (quantity_limit || 1)) * 100
                    )}%`,
                  }}
                />
              </div>
            </div>
          )}
        </div>

        {/* Action Button */}
        <div className="pt-2 border-t border-slate-100 dark:border-slate-800">
          {dealStatus === 'ACTIVE' && !is_sold_out && variant.stock > 0 ? (
            <Button
              variant="primary"
              size="sm"
              onClick={onAddToCart}
              disabled={isAddingToCart}
              className="w-full flex items-center justify-center gap-1.5 rounded-xl font-semibold"
            >
              <ShoppingBag className="w-3.5 h-3.5" />
              <span>Claim Deal</span>
            </Button>
          ) : (
            <Link to={`/products/${variant.product_slug}`}>
              <Button
                variant="outline"
                size="sm"
                className="w-full flex items-center justify-center gap-1.5 rounded-xl font-semibold text-slate-700 dark:text-slate-200 border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                <span>View Details</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Button>
            </Link>
          )}
        </div>
      </div>
    </Card>
  );
};
