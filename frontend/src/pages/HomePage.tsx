import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  ArrowUpRight,
  Sparkles,
  ShieldCheck,
  Truck,
  CreditCard,
  Headphones,
  Star,
  CheckCircle2,
  Clock,
  TrendingUp,
  Eye,
  Tag,
  ShoppingBag,
  Package,
  UserCheck,
} from 'lucide-react';

import { useAppSelector } from '@/store/hooks';
import { selectCurrentUser, selectIsAuthenticated } from '@/store/slices/authSlice';
import { useGetCategoriesQuery, useGetProductsQuery, useGetFeaturedDealsQuery } from '@/services/catalogApi';
import { CurvedHeroSlider } from '@/components/home/CurvedHeroSlider';
import { ProductCard } from '@/components/catalog/ProductCard';
import { ProductCardSkeleton } from '@/components/catalog/ProductCardSkeleton';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { formatCurrency } from '@/utils/currency';

export const HomePage: React.FC = () => {
  const [activeTab, setActiveTab] = useState<'bestseller' | 'toprated' | 'newarrival'>('bestseller');
  const isAuthenticated = useAppSelector(selectIsAuthenticated);
  const currentUser = useAppSelector(selectCurrentUser);

  // Live queries to working backend
  const { data: categories, isLoading: isCategoriesLoading } = useGetCategoriesQuery();

  const { data: featuredDealsData, isLoading: isFeaturedDealsLoading } = useGetFeaturedDealsQuery();
  const featuredDeals = featuredDealsData?.results || [];
  const topFeaturedDeal = featuredDeals[0];
  const dealSampleItems = topFeaturedDeal?.sample_items || [];

  const { data: onSaleData, isLoading: isOnSaleLoading } = useGetProductsQuery({
    on_sale: 'true',
  });
  const onSaleProducts = onSaleData?.results || [];

  const orderingParam =
    activeTab === 'bestseller'
      ? '-sales_count'
      : activeTab === 'toprated'
      ? '-views_count'
      : '-created_at';

  const { data: tabData, isLoading: isTabLoading } = useGetProductsQuery({
    ordering: orderingParam,
  });
  const tabProducts = tabData?.results || [];

  const quickSearchTags = [
    { label: 'Traditional Kemis', query: 'Traditional Kemis' },
    { label: 'Yirgacheffe Coffee', query: 'Yirgacheffe Coffee' },
    { label: 'Anbessa Leather', query: 'Anbessa Leather' },
    { label: 'Samsung Galaxy', query: 'Samsung Galaxy' },
    { label: 'Authentic Berbere', query: 'Authentic Berbere' },
    { label: 'Smart TVs', query: 'Smart TVs' },
  ];

  return (
    <div className="space-y-10 sm:space-y-14 pb-16">
      {/* =========================================================================
          HERO & VALUE PILLARS CONTAINER
          (Tightly coupled so trust strip seamlessly follows the hero slider,
           drastically reducing the distance to top categories)
          ========================================================================= */}
      <div className="space-y-3.5 sm:space-y-4">
        {/* HERO SECTION (Refined visual hierarchy, Manrope typography & precise spacing) */}
        <section className="relative pt-10 sm:pt-12 pb-2 overflow-hidden text-center bg-gradient-to-b from-purple-50/40 via-white to-slate-50/80 rounded-3xl border border-slate-200/70 shadow-sm">
          {/* Subtle decorative background ambient glow */}
          <div className="absolute top-0 left-1/2 -translate-x-1/2 w-full max-w-5xl h-64 bg-gradient-to-b from-purple-100/40 to-transparent blur-2xl rounded-full pointer-events-none -z-0" />

          <div className="relative z-10 max-w-5xl mx-auto px-4 sm:px-6">
            {/* Eyebrow Badge (14–15px semibold, centered, subtle purple border & background) */}
            <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full text-[14px] sm:text-[14.5px] font-semibold bg-brand-50/80 dark:bg-brand-950/60 text-brand-700 dark:text-brand-300 border border-brand-200/70 dark:border-brand-800/80 shadow-2xs mb-6 select-none transition-all duration-200">
              <Sparkles className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-amber-500 flex-shrink-0" />
              <span>Ethiopia's Premier Online Marketplace</span>
            </div>

            {/* Main Headline (Scaled 48-72px via CSS clamp(), font-extrabold ~800, compact line-height 1.08) */}
            <h1 className="text-[clamp(2.125rem,4.8vw,4.25rem)] font-extrabold text-slate-900 dark:text-slate-100 tracking-tight leading-[1.12] sm:leading-[1.1]">
              Find Everything{' '}
              <span
                className="group relative inline-flex items-center justify-center align-middle mx-1.5 sm:mx-2 lg:mx-2.5 -mt-1 sm:-mt-1.5 lg:-mt-2 flex-shrink-0 select-none cursor-pointer"
                title="Authentic Ethiopian Lifestyle & Heritage"
              >
                {/* Ambient authentic gold halo glow */}
                <span
                  className="absolute -inset-1 sm:-inset-1.5 rounded-full blur-xs opacity-60 group-hover:opacity-90 transition-opacity duration-300 pointer-events-none"
                  style={{
                    background:
                      'radial-gradient(circle, rgba(234,179,8,0.45) 0%, rgba(180,130,30,0.2) 65%, transparent 100%)',
                  }}
                  aria-hidden="true"
                />

                {/* Outer 24K Multi-Stop Metallic Gold Ring with Embossed Bevel & Luster */}
                <span
                  className="relative p-[2.5px] sm:p-[3.5px] lg:p-[4px] rounded-full aspect-square w-10 h-10 sm:w-12 sm:h-12 lg:w-16 lg:h-16 shadow-[0_3px_12px_rgba(180,130,30,0.38),0_1px_3px_rgba(0,0,0,0.18)] transition-all duration-300 ease-out group-hover:scale-105 group-hover:shadow-[0_6px_22px_rgba(212,175,55,0.6),0_2px_4px_rgba(0,0,0,0.22)]"
                  style={{
                    background:
                      'linear-gradient(135deg, #bf953f 0%, #fcf6ba 26%, #b38728 51%, #fbf5b7 76%, #8a5a18 100%)',
                  }}
                >
                  {/* Concentric Precision Inner Gold Hairline Rim */}
                  <span
                    className="relative flex w-full h-full rounded-full p-[1.5px] sm:p-[2px] shadow-[inset_0_1px_2px_rgba(0,0,0,0.4),inset_0_-1px_1px_rgba(255,255,255,0.7)]"
                    style={{
                      background:
                        'linear-gradient(45deg, #7a5214 0%, #f7d774 45%, #ffffff 50%, #f7d774 55%, #8c6721 100%)',
                    }}
                  >
                    {/* Photo Container Frame with Inset Shadow */}
                    <span className="relative w-full h-full rounded-full overflow-hidden bg-slate-900 shadow-inner">
                      <img
                        src="https://res.cloudinary.com/dheg0kjs0/image/upload/f_auto,q_auto,w_240,h_240,c_fill,g_auto/v1793285948/eyoel-kahssay-Ma8X7LUr1gM-unsplash.webp"
                        alt="Ethiopian Lifestyle"
                        className="w-full h-full object-cover rounded-full scale-105 group-hover:scale-110 transition-transform duration-500 ease-out"
                        width={80}
                        height={80}
                        loading="eager"
                      />

                      {/* Realistic Curved Lens Gloss Reflection */}
                      <span
                        className="absolute inset-0 rounded-full bg-gradient-to-b from-white/35 via-white/5 to-transparent pointer-events-none opacity-80 group-hover:opacity-100 transition-opacity"
                        aria-hidden="true"
                      />

                      {/* Micro-gleam highlight on upper-left quadrant */}
                      <span
                        className="absolute top-0.5 left-0.5 sm:top-1 sm:left-1 w-2.5 h-2.5 sm:w-3 sm:h-3 bg-white/60 rounded-full blur-[1px] pointer-events-none"
                        aria-hidden="true"
                      />
                    </span>
                  </span>
                </span>
              </span>{' '}
              You Love in One Place
              <br />
              <span className="bg-gradient-to-r from-brand-600 via-indigo-600 to-amber-600 bg-clip-text text-transparent">
                Fashion, Tech, Lifestyle & More
              </span>
            </h1>

            {/* CTA Buttons (Height 48-50px, typography 16-17px font-semibold, hover & focus states) */}
            <div className="mt-6 sm:mt-7 flex flex-wrap items-center justify-center gap-3 sm:gap-4">
              <Link
                to="/products"
                className="h-12 sm:h-[50px] px-7 inline-flex items-center justify-center rounded-xl bg-brand-600 hover:bg-brand-700 active:bg-brand-800 text-white font-semibold text-[16px] sm:text-[16.5px] shadow-sm hover:shadow active:scale-[0.99] transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-brand-500 focus:ring-offset-2"
              >
                Explore Products <ArrowRight className="w-4 h-4 ml-2" />
              </Link>
              <Link
                to="/deals"
                className="h-12 sm:h-[50px] px-6 inline-flex items-center justify-center rounded-xl bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 active:bg-slate-100 text-slate-800 dark:text-slate-200 border border-slate-200/90 dark:border-slate-700 shadow-2xs hover:border-slate-300 active:scale-[0.99] font-semibold text-[16px] sm:text-[16.5px] transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-brand-500 focus:ring-offset-2"
              >
                <Tag className="w-4 h-4 mr-2 text-brand-600 dark:text-brand-400" /> Special Deals
              </Link>
            </div>

            {/* Popular Searches (Label 12-13px semibold, tags 13-14px font-medium, lightweight & clickable) */}
            <div className="mt-9 mb-5 sm:mb-6 flex flex-wrap items-center justify-center gap-2">
              <span className="text-[12px] sm:text-[12.5px] font-semibold uppercase tracking-wider text-slate-400 mr-1.5 select-none">
                POPULAR SEARCHES:
              </span>
              {quickSearchTags.map((tag) => (
                <Link
                  key={tag.label}
                  to={`/products?search=${encodeURIComponent(tag.query)}`}
                  className="text-[13px] sm:text-[13.5px] font-medium px-3.5 py-1.5 bg-slate-100 dark:bg-slate-800/80 hover:bg-slate-200/90 dark:hover:bg-slate-700 active:bg-slate-200 text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white rounded-lg transition-all duration-150 border border-slate-200/70 dark:border-slate-700 shadow-2xs hover:border-slate-300 dark:hover:border-slate-600 focus:outline-none focus:ring-2 focus:ring-brand-500"
                >
                  {tag.label}
                </Link>
              ))}
            </div>
          </div>

          {/* 60FPS Hardware-Accelerated Curved Hero Panoramic Slider */}
          <div className="mt-3 sm:mt-4">
            <CurvedHeroSlider />
          </div>
        </section>

        {/* ARTISTIC SLEEK TRUST RIBBON (Visually appealing purple-accented trust strip) */}
        <div className="relative overflow-hidden py-3 sm:py-3.5 px-4 sm:px-6 rounded-2xl bg-gradient-to-r from-purple-50/70 via-white to-purple-50/70 dark:from-slate-900/90 dark:via-slate-800/80 dark:to-slate-900/90 border border-purple-100/90 dark:border-purple-900/40 shadow-2xs hover:border-purple-200/90 dark:hover:border-purple-800/50 transition-all">
          {/* Subtle artistic top luminous ambient highlight */}
          <div className="absolute inset-x-8 top-0 h-px bg-gradient-to-r from-transparent via-purple-400/40 to-transparent" />
          <div className="absolute -top-10 left-1/2 -translate-x-1/2 w-80 h-16 bg-purple-200/20 dark:bg-purple-900/20 blur-xl rounded-full pointer-events-none" />

          <div className="relative z-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 divide-y sm:divide-y-0 lg:divide-x divide-purple-100/80 dark:divide-purple-900/40">
            {/* Express Delivery */}
            <div className="group flex items-center gap-3 py-1 sm:py-0 transition-transform duration-150">
              <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-purple-500 to-indigo-600 text-white flex items-center justify-center flex-shrink-0 shadow-xs shadow-purple-500/20 group-hover:scale-105 transition-transform duration-200">
                <Truck className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <h4 className="font-bold text-xs sm:text-[13px] text-slate-800 dark:text-slate-200 group-hover:text-purple-700 dark:group-hover:text-purple-300 transition-colors truncate">
                  Express Delivery
                </h4>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">Addis Ababa & regions</p>
              </div>
            </div>

            {/* 100% Authentic */}
            <div className="group flex items-center gap-3 py-1 sm:py-0 sm:pl-4 lg:pl-6 transition-transform duration-150">
              <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-indigo-500 to-purple-600 text-white flex items-center justify-center flex-shrink-0 shadow-xs shadow-indigo-500/20 group-hover:scale-105 transition-transform duration-200">
                <ShieldCheck className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <h4 className="font-bold text-xs sm:text-[13px] text-slate-800 dark:text-slate-200 group-hover:text-purple-700 dark:group-hover:text-purple-300 transition-colors truncate">
                  100% Authentic
                </h4>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">Verified quality products</p>
              </div>
            </div>

            {/* Local Payments Supported (Generic: avoids naming specific companies) */}
            <div className="group flex items-center gap-3 py-1 sm:py-0 sm:pl-4 lg:pl-6 transition-transform duration-150">
              <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-purple-600 to-fuchsia-600 text-white flex items-center justify-center flex-shrink-0 shadow-xs shadow-purple-600/20 group-hover:scale-105 transition-transform duration-200">
                <CreditCard className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <h4 className="font-bold text-xs sm:text-[13px] text-slate-800 dark:text-slate-200 group-hover:text-purple-700 dark:group-hover:text-purple-300 transition-colors truncate">
                  Local Payments Supported
                </h4>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">Mobile banking & cards</p>
              </div>
            </div>

            {/* Customer Care */}
            <div className="group flex items-center gap-3 py-1 sm:py-0 sm:pl-4 lg:pl-6 transition-transform duration-150">
              <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-violet-600 to-brand-700 text-white flex items-center justify-center flex-shrink-0 shadow-xs shadow-violet-600/20 group-hover:scale-105 transition-transform duration-200">
                <Headphones className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <h4 className="font-bold text-xs sm:text-[13px] text-slate-800 dark:text-slate-200 group-hover:text-purple-700 dark:group-hover:text-purple-300 transition-colors truncate">
                  Local Support
                </h4>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">Amharic & English care</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* =========================================================================
          FEATURED CATEGORIES (Live from Backend)
          ========================================================================= */}
      <section className="space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-brand-600 dark:text-brand-400">
              Browse Departments
            </span>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-slate-100 mt-1">
              Top Categories
            </h2>
          </div>
          <Link
            to="/products"
            className="text-sm font-semibold text-brand-600 dark:text-brand-400 hover:text-brand-800 dark:hover:text-brand-300 flex items-center gap-1 group"
          >
            All Categories
            <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
          </Link>
        </div>

        {isCategoriesLoading ? (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="aspect-square rounded-2xl bg-slate-100 animate-pulse" />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4 sm:gap-6">
            {categories?.slice(0, 10).map((cat) => (
              <Link
                key={cat.id}
                to={`/products?category=${cat.id}`}
                className="group relative flex flex-col justify-end p-4 rounded-2xl overflow-hidden bg-slate-900 aspect-square shadow-sm hover:shadow-xl transition-all duration-300 hover:-translate-y-1"
              >
                {/* Category Image from Cloudinary */}
                {cat.image ? (
                  <img
                    src={cat.image}
                    alt={cat.name}
                    loading="lazy"
                    className="absolute inset-0 w-full h-full object-cover object-center group-hover:scale-105 transition-transform duration-500 opacity-80 group-hover:opacity-90"
                  />
                ) : (
                  <div className="absolute inset-0 bg-gradient-to-br from-slate-800 to-slate-950" />
                )}

                {/* Dark gradient for text readability */}
                <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/40 to-transparent" />

                {/* Category Info */}
                <div className="relative z-10 text-white">
                  <h3 className="font-bold text-base sm:text-lg tracking-tight group-hover:text-blue-300 transition-colors">
                    {cat.name}
                  </h3>
                  <div className="flex items-center justify-between mt-1 text-xs text-slate-300">
                    <span>
                      {cat.children && cat.children.length > 0
                        ? `${cat.children.length} Subcategories`
                        : 'Explore items'}
                    </span>
                    <span className="text-blue-400 group-hover:translate-x-1 transition-transform">
                      &rarr;
                    </span>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>

      {/* =========================================================================
          FLASH DEALS / PROMOTIONAL SALES (Live Working Backend)
          ========================================================================= */}
      {(dealSampleItems.length > 0 || (onSaleProducts && onSaleProducts.length > 0)) && (
        <section className="p-6 sm:p-8 rounded-3xl bg-gradient-to-br from-amber-500/10 via-rose-500/5 to-blue-500/10 dark:from-amber-500/5 dark:via-rose-500/5 dark:to-blue-500/5 border border-amber-200/60 dark:border-amber-500/20 shadow-sm space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border border-rose-200/80 dark:border-rose-800/50">
                <Tag className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400" /> Limited-Time Promotions
              </div>
              <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-slate-100">
                {topFeaturedDeal?.name || 'Special Holiday Discounts & Flash Deals'}
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-400 max-w-2xl">
                {topFeaturedDeal?.description ||
                  'Save big on verified electronics, Habesha apparel, and gourmet Ethiopian coffee with guaranteed promo discounts.'}
              </p>
            </div>

            {/* Status Badge */}
            <div className="flex items-center gap-2 px-3.5 py-1.5 bg-white dark:bg-slate-900 rounded-lg border border-slate-200 dark:border-slate-800 shadow-2xs text-slate-700 dark:text-slate-300 font-medium text-xs sm:text-sm self-start sm:self-auto">
              <Clock className="w-4 h-4 text-brand-600 dark:text-brand-400" />
              <span>
                {featuredDeals.length > 0
                  ? `${featuredDeals.length} Active Campaigns`
                  : 'Active Deals Today'}
              </span>
            </div>
          </div>

          {/* Discounted Products Grid: Show dealSampleItems first, or fallback to onSaleProducts */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
            {isFeaturedDealsLoading || isOnSaleLoading ? (
              Array.from({ length: 4 }).map((_, i) => <ProductCardSkeleton key={i} />)
            ) : dealSampleItems.length > 0 ? (
              dealSampleItems.slice(0, 4).map((item) => (
                <div
                  key={item.id}
                  className="group flex flex-col h-full overflow-hidden border border-slate-200 dark:border-slate-800 hover:border-brand-400 dark:hover:border-brand-500 hover:shadow-lg transition-all duration-200 rounded-2xl bg-white dark:bg-slate-900"
                >
                  <Link
                    to={`/products/${item.variant.product_slug}`}
                    className="relative aspect-square w-full bg-slate-50 dark:bg-slate-800 overflow-hidden block"
                  >
                    {item.variant.image_url ? (
                      <img
                        src={item.variant.image_url}
                        alt={item.variant.product_name}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-slate-400 text-xs">
                        No image available
                      </div>
                    )}
                    {item.discount_percentage > 0 && (
                      <div className="absolute top-2.5 left-2.5">
                        <span className="px-2.5 py-1 rounded-full text-xs font-black bg-rose-600 text-white shadow-md">
                          -{Math.round(item.discount_percentage)}% OFF
                        </span>
                      </div>
                    )}
                  </Link>

                  <div className="p-4 flex flex-col flex-1 justify-between gap-3">
                    <div>
                      <Link
                        to={`/products/${item.variant.product_slug}`}
                        className="font-bold text-sm text-slate-900 dark:text-slate-100 hover:text-brand-600 dark:hover:text-brand-400 transition-colors line-clamp-2"
                      >
                        {item.variant.product_name}
                      </Link>

                      <div className="mt-2.5 flex flex-wrap items-baseline gap-2">
                        <span className="text-lg sm:text-xl font-extrabold text-slate-900 dark:text-slate-100 whitespace-nowrap">
                          {formatCurrency(item.deal_price)}
                        </span>
                        {parseFloat(item.variant.regular_price) > parseFloat(item.deal_price) && (
                          <span className="text-xs font-medium text-slate-400 dark:text-slate-500 line-through whitespace-nowrap">
                            {formatCurrency(item.variant.regular_price)}
                          </span>
                        )}
                      </div>

                      {item.quantity_limit !== null && (
                        <div className="mt-2 space-y-1">
                          <div className="flex items-center justify-between text-[11px] font-semibold text-slate-600 dark:text-slate-400">
                            <span>Promotional Quota</span>
                            <span>
                              {item.remaining_quantity !== null
                                ? `${item.remaining_quantity} left`
                                : 'Available'}
                            </span>
                          </div>
                          <div className="w-full h-1.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                            <div
                              className="h-full bg-rose-500 rounded-full transition-all"
                              style={{
                                width: `${Math.min(
                                  100,
                                  ((item.quantity_sold || 0) / (item.quantity_limit || 1)) * 100
                                )}%`,
                              }}
                            />
                          </div>
                        </div>
                      )}
                    </div>

                    <div className="pt-2 border-t border-slate-100 dark:border-slate-800">
                      <Link to={`/products/${item.variant.product_slug}`}>
                        <Button
                          variant="outline"
                          size="sm"
                          className="w-full flex items-center justify-center gap-1.5 rounded-xl font-semibold text-slate-700 dark:text-slate-200 border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800"
                        >
                          <ShoppingBag className="w-3.5 h-3.5" />
                          <span>Claim Deal</span>
                          <ArrowRight className="w-3.5 h-3.5" />
                        </Button>
                      </Link>
                    </div>
                  </div>
                </div>
              ))
            ) : (
              onSaleProducts.slice(0, 4).map((product) => (
                <ProductCard key={product.id} product={product} />
              ))
            )}
          </div>

          <div className="text-center pt-2">
            <Link to="/deals">
              <Button
                variant="outline"
                size="md"
                className="font-semibold text-slate-700 dark:text-slate-200 border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-xl"
              >
                View All Deals & Special Sales ({featuredDeals.length} Active Campaigns){' '}
                <ArrowRight className="w-4 h-4 ml-1.5" />
              </Button>
            </Link>
          </div>
        </section>
      )}

      {/* =========================================================================
          TRENDING & BEST SELLERS TABS (Live Working Backend - Clean Segmented Control)
          ========================================================================= */}
      <section className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-brand-600 dark:text-brand-400">
              Curated Catalog
            </span>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-slate-100 mt-0.5">
              Featured Marketplace Picks
            </h2>
          </div>

          {/* Clean Interactive Tabs without Emojis */}
          <div className="flex flex-wrap sm:flex-nowrap items-center justify-center max-w-full p-1 bg-slate-100/90 dark:bg-slate-800 rounded-xl border border-slate-200/60 dark:border-slate-700">
            <button
              type="button"
              onClick={() => setActiveTab('bestseller')}
              className={`flex items-center gap-1.5 px-4 py-2 text-xs sm:text-sm font-semibold rounded-lg transition-all ${
                activeTab === 'bestseller'
                  ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <TrendingUp className="w-3.5 h-3.5 text-brand-600 dark:text-brand-400" /> Best Sellers
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('toprated')}
              className={`flex items-center gap-1.5 px-4 py-2 text-xs sm:text-sm font-semibold rounded-lg transition-all ${
                activeTab === 'toprated'
                  ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Eye className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" /> Most Popular
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('newarrival')}
              className={`flex items-center gap-1.5 px-4 py-2 text-xs sm:text-sm font-semibold rounded-lg transition-all ${
                activeTab === 'newarrival'
                  ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5 text-amber-500" /> New Arrivals
            </button>
          </div>
        </div>

        {/* Tab Products Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
          {isTabLoading
            ? Array.from({ length: 8 }).map((_, i) => <ProductCardSkeleton key={i} />)
            : tabProducts?.slice(0, 8).map((product) => (
                <ProductCard key={product.id} product={product} />
              ))}
        </div>

        <div className="text-center pt-4">
          <Link to="/products">
            <Button variant="primary" size="lg" className="rounded-xl px-8 shadow-sm">
              Browse Full Catalog ({tabData?.count || tabProducts.length || 100}+ Products)
              <ArrowRight className="w-4 h-4 ml-2" />
            </Button>
          </Link>
        </div>
      </section>

      {/* =========================================================================
          ETHIOPIAN ARTISAN & HERITAGE SPOTLIGHT BANNER
          ========================================================================= */}
      <section className="relative rounded-3xl overflow-hidden bg-slate-950 text-white shadow-xl">
        <div className="absolute inset-0 opacity-40">
          <img
            src="https://res.cloudinary.com/dheg0kjs0/image/upload/f_auto,q_auto,w_1200,c_limit/v1793285948/eyoel-kahssay-Ma8X7LUr1gM-unsplash.webp"
            alt="Ethiopian Heritage"
            className="w-full h-full object-cover object-center"
          />
        </div>
        <div className="absolute inset-0 bg-gradient-to-r from-slate-950 via-slate-950/85 to-transparent" />

        <div className="relative z-10 p-8 sm:p-12 lg:p-16 max-w-2xl space-y-4">
          <Badge variant="warning" size="md" className="bg-amber-400 text-slate-950 font-bold">
            Artisan Pride • 100% Ethiopian
          </Badge>
          <h2 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight leading-tight">
            Authentic Shema Cotton, Leather & Buna
          </h2>
          <p className="text-slate-300 text-sm sm:text-base leading-relaxed">
            Support local Ethiopian weavers, potters, and coffee farmers. Handcrafted Habesha Kemis, four-fold Gabi blankets, genuine Anbessa cowhide boots, and single-origin Yirgacheffe coffee beans delivered directly to your door.
          </p>
          <div className="pt-2 flex flex-wrap gap-3 sm:gap-4">
            <Link to="/products?category=68">
              <button
                type="button"
                className="px-6 py-3 bg-white hover:bg-slate-100 text-slate-900 font-semibold rounded-xl transition-all flex items-center gap-2 text-sm shadow-sm hover:scale-[1.02] active:scale-[0.98]"
              >
                Shop Heritage Collection <ArrowRight className="w-4 h-4" />
              </button>
            </Link>
            <Link to="/products?category=87">
              <button
                type="button"
                className="px-6 py-3 bg-white/10 hover:bg-white/20 text-white font-semibold rounded-xl border border-white/20 transition-all text-sm backdrop-blur-sm"
              >
                Single-Origin Buna Coffee
              </button>
            </Link>
          </div>
        </div>
      </section>

      {/* =========================================================================
          VERIFIED CUSTOMER REVIEWS (Authentic Seed Data with Product Links)
          ========================================================================= */}
      <section className="space-y-6">
        <div className="text-center max-w-xl mx-auto space-y-2">
          <span className="text-xs font-bold uppercase tracking-wider text-brand-600 dark:text-brand-400">
            Real Shopper Feedback
          </span>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-slate-100">
            Loved by Customers Across Ethiopia
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Verified ratings and authentic reviews from shoppers in Addis Ababa and beyond.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {[
            {
              id: 1,
              author: 'Selamawit Desta',
              location: 'Addis Ababa',
              avatarInitials: 'SD',
              rating: 5,
              comment:
                'Absolutely gorgeous dress! The handwoven cotton feels lightweight and the golden Tibeb embroidery shines beautifully for Timket festivities. Highly recommend!',
              product: {
                name: 'Royal Habesha Kemis with Golden Tibeb',
                slug: 'royal-habesha-kemis-gold-tibeb',
                price: '14,500.00',
                category: 'Traditional Habesha Wear',
                image:
                  'https://res.cloudinary.com/dheg0kjs0/image/upload/v1/yoshop/products/traditional-habesha-wear/royal-habesha-kemis-gold-tibeb/featured',
              },
            },
            {
              id: 2,
              author: 'Abebe Bikila',
              location: 'Bole, Addis',
              avatarInitials: 'AB',
              rating: 5,
              comment:
                'Classic Ethiopian leather boots. Durable sole, stylish look, and extremely comfortable once broken in. Delivered in 24 hours!',
              product: {
                name: 'Handcrafted Anbessa Leather Desert Chukka Boots',
                slug: 'handcrafted-anbessa-leather-boots',
                price: '4,200.00',
                category: 'Shoes & Footwear',
                image:
                  'https://res.cloudinary.com/dheg0kjs0/image/upload/v1/yoshop/products/shoes-footwear/handcrafted-anbessa-leather-boots/featured',
              },
            },
            {
              id: 3,
              author: 'Mahlet Gebre',
              location: 'Kazanchis',
              avatarInitials: 'MG',
              rating: 5,
              comment:
                'Fresh roast date stamped on the bag. The aroma filled the entire kitchen as soon as I opened the seal. Best Yirgacheffe in town.',
              product: {
                name: 'Yirgacheffe Grade 1 Arabica Coffee Beans',
                slug: 'yirgacheffe-single-origin-coffee-beans',
                price: '650.00',
                category: 'Ethiopian Specialty Coffee',
                image:
                  'https://res.cloudinary.com/dheg0kjs0/image/upload/v1/yoshop/products/ethiopian-specialty-coffee/yirgacheffe-single-origin-coffee-beans/featured',
              },
            },
          ].map((item) => (
            <div
              key={item.id}
              className="flex flex-col justify-between p-4 sm:p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs hover:shadow-lg transition-all duration-300 space-y-4 hover:-translate-y-0.5"
            >
              <div className="space-y-3">
                {/* Header: Stars & Verified Badge */}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1 text-amber-500">
                    {Array.from({ length: item.rating }).map((_, i) => (
                      <Star key={i} className="w-4 h-4 fill-current" />
                    ))}
                  </div>
                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40 px-2 py-0.5 rounded-full border border-emerald-200/70 dark:border-emerald-800/40">
                    <CheckCircle2 className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
                    Verified Buyer
                  </span>
                </div>

                {/* Review Text */}
                <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed italic">
                  "{item.comment}"
                </p>

                {/* Customer Author Row */}
                <div className="flex items-center gap-2.5 pt-1">
                  <div className="w-8 h-8 rounded-full bg-brand-100 dark:bg-brand-900/40 text-brand-700 dark:text-brand-300 text-xs font-bold flex items-center justify-center flex-shrink-0">
                    {item.avatarInitials}
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate">
                      {item.author}
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                      {item.location}
                    </p>
                  </div>
                </div>
              </div>

              {/* Interactive Attached Product Snippet (Clickable to /products/:slug) */}
              <Link
                to={`/products/${item.product.slug}`}
                className="group flex items-center gap-3 p-2.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/80 hover:border-brand-500 dark:hover:border-brand-500 hover:bg-white dark:hover:bg-slate-800 transition-all duration-200"
              >
                <div className="relative w-12 h-12 rounded-xl overflow-hidden bg-slate-200 dark:bg-slate-700 flex-shrink-0 border border-slate-200/60 dark:border-slate-700">
                  <img
                    src={item.product.image}
                    alt={item.product.name}
                    loading="lazy"
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                  />
                </div>
                <div className="min-w-0 flex-1">
                  <span className="text-[10px] font-semibold text-brand-600 dark:text-brand-400 uppercase tracking-wide block truncate">
                    {item.product.category}
                  </span>
                  <h4 className="text-xs font-bold text-slate-800 dark:text-slate-200 group-hover:text-brand-600 dark:group-hover:text-brand-400 transition-colors truncate">
                    {item.product.name}
                  </h4>
                  <span className="text-xs font-extrabold text-slate-900 dark:text-slate-100">
                    {formatCurrency(item.product.price)}
                  </span>
                </div>
                <div className="w-7 h-7 rounded-lg bg-white dark:bg-slate-700 border border-slate-200/70 dark:border-slate-600 flex items-center justify-center flex-shrink-0 text-slate-400 dark:text-slate-300 group-hover:text-brand-600 dark:group-hover:text-brand-400 group-hover:border-brand-300 dark:group-hover:border-brand-500 shadow-2xs group-hover:translate-x-0.5 transition-all">
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </div>
              </Link>
            </div>
          ))}
        </div>
      </section>

      {/* =========================================================================
          MEMBER PERKS / REGISTRATION CALL TO ACTION
          ========================================================================= */}
      <section className="relative overflow-hidden p-8 sm:p-12 rounded-3xl bg-gradient-to-br from-slate-900 via-slate-900 to-brand-950 text-white text-center max-w-4xl mx-auto shadow-xl border border-slate-800">
        {/* Decorative backdrop glow */}
        <div
          aria-hidden="true"
          className="absolute -top-24 -right-24 w-72 h-72 bg-brand-500/10 rounded-full blur-3xl pointer-events-none"
        />
        <div
          aria-hidden="true"
          className="absolute -bottom-24 -left-24 w-72 h-72 bg-indigo-500/10 rounded-full blur-3xl pointer-events-none"
        />

        <div className="relative z-10 space-y-6">
          {isAuthenticated ? (
            <>
              <span className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full text-xs font-semibold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 backdrop-blur-sm">
                <UserCheck className="w-3.5 h-3.5" /> Welcome Back, {currentUser?.full_name?.split(' ')[0] || currentUser?.full_name || 'Shopper'}
              </span>

              <div className="space-y-2 max-w-2xl mx-auto">
                <h2 className="text-2xl sm:text-4xl font-extrabold tracking-tight text-white">
                  Track Your Orders & Unlock Member Perks
                </h2>
                <p className="text-slate-300 text-sm sm:text-base leading-relaxed">
                  Your YoShop account gives you real-time shipment updates, order history, and access to exclusive flash deals across Ethiopia.
                </p>
              </div>

              {/* Action Buttons for Logged-In Member */}
              <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                <Link
                  to="/orders"
                  className="h-11 sm:h-12 px-6 inline-flex items-center justify-center rounded-xl bg-brand-600 hover:bg-brand-500 active:bg-brand-700 text-white font-semibold text-sm sm:text-base shadow-sm transition-all duration-200"
                >
                  <Package className="w-4 h-4 mr-2" /> View My Orders
                </Link>
                <Link
                  to="/deals"
                  className="h-11 sm:h-12 px-6 inline-flex items-center justify-center rounded-xl bg-slate-800/90 hover:bg-slate-700/90 active:bg-slate-800 text-slate-100 border border-slate-700 font-semibold text-sm sm:text-base transition-all duration-200"
                >
                  <Tag className="w-4 h-4 mr-2 text-brand-400" /> Explore Flash Deals
                </Link>
              </div>
            </>
          ) : (
            <>
              <span className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full text-xs font-semibold bg-brand-500/20 text-brand-300 border border-brand-500/30 backdrop-blur-sm">
                <Sparkles className="w-3.5 h-3.5" /> Exclusive Member Perks
              </span>

              <div className="space-y-2 max-w-2xl mx-auto">
                <h2 className="text-2xl sm:text-4xl font-extrabold tracking-tight text-white">
                  Join YoShop for Better Deals & Live Order Tracking
                </h2>
                <p className="text-slate-300 text-sm sm:text-base leading-relaxed">
                  Create your free account today to track orders in real time, leave verified reviews, save favorites, and enjoy priority access to seasonal holiday sales.
                </p>
              </div>

              {/* Perks Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 text-left max-w-2xl mx-auto">
                <div className="p-3.5 rounded-xl bg-slate-800/60 border border-slate-700/60">
                  <div className="flex items-center gap-2 text-brand-300 text-xs font-semibold mb-1">
                    <Truck className="w-4 h-4" /> Live Tracking
                  </div>
                  <p className="text-xs text-slate-300">
                    Step-by-step updates from dispatch to your door in Addis Ababa.
                  </p>
                </div>
                <div className="p-3.5 rounded-xl bg-slate-800/60 border border-slate-700/60">
                  <div className="flex items-center gap-2 text-amber-300 text-xs font-semibold mb-1">
                    <Tag className="w-4 h-4" /> Flash Discounts
                  </div>
                  <p className="text-xs text-slate-300">
                    First access to holiday sales, Habesha fashion, and tech drops.
                  </p>
                </div>
                <div className="p-3.5 rounded-xl bg-slate-800/60 border border-slate-700/60">
                  <div className="flex items-center gap-2 text-emerald-300 text-xs font-semibold mb-1">
                    <CheckCircle2 className="w-4 h-4" /> Verified Reviews
                  </div>
                  <p className="text-xs text-slate-300">
                    Rate products and help Ethiopian shoppers find authentic quality.
                  </p>
                </div>
              </div>

              {/* Action Buttons for Guest */}
              <div className="flex flex-wrap items-center justify-center gap-3 pt-3">
                <Link
                  to="/register"
                  className="h-11 sm:h-12 px-7 inline-flex items-center justify-center rounded-xl bg-brand-600 hover:bg-brand-500 active:bg-brand-700 text-white font-semibold text-sm sm:text-base shadow-sm transition-all duration-200"
                >
                  Create Free Account <ArrowRight className="w-4 h-4 ml-2" />
                </Link>
                <Link
                  to="/login"
                  className="h-11 sm:h-12 px-6 inline-flex items-center justify-center rounded-xl bg-slate-800/90 hover:bg-slate-700/90 active:bg-slate-800 text-slate-200 border border-slate-700 font-semibold text-sm sm:text-base transition-all duration-200"
                >
                  Already a member? Sign In
                </Link>
              </div>
            </>
          )}
        </div>
      </section>
    </div>
  );
};
