import React from 'react';
import { Star, StarHalf, Filter, X } from 'lucide-react';
import type { RatingSummaryResponse } from '@/types/catalog';

interface ProductRatingSummaryProps {
  summary?: RatingSummaryResponse | null;
  averageRating?: number | null;
  totalReviews?: number;
  selectedRating?: number | null;
  onSelectRating?: (rating: number | null) => void;
  isLoading?: boolean;
}

export const ProductRatingSummary: React.FC<ProductRatingSummaryProps> = ({
  summary,
  averageRating = 0,
  totalReviews = 0,
  selectedRating = null,
  onSelectRating,
  isLoading = false,
}) => {
  const avg = summary?.average_rating ?? (averageRating || 0);
  const total = summary?.total_reviews ?? totalReviews;
  const distribution = summary?.rating_distribution || {
    5: 0,
    4: 0,
    3: 0,
    2: 0,
    1: 0,
  };
  const percentages = summary?.rating_percentages || {
    5: 0,
    4: 0,
    3: 0,
    2: 0,
    1: 0,
  };

  const renderStars = (rating: number) => {
    return (
      <div className="flex items-center gap-1" aria-label={`Rating: ${rating.toFixed(1)} out of 5 stars`}>
        {[1, 2, 3, 4, 5].map((star) => {
          if (rating >= star) {
            return (
              <Star
                key={star}
                className="w-5 h-5 text-amber-500 fill-amber-500 drop-shadow-2xs"
              />
            );
          } else if (rating >= star - 0.5) {
            return (
              <StarHalf
                key={star}
                className="w-5 h-5 text-amber-500 fill-amber-500 drop-shadow-2xs"
              />
            );
          } else {
            return (
              <Star
                key={star}
                className="w-5 h-5 text-slate-200 dark:text-neutral-700 fill-slate-100 dark:fill-neutral-800"
              />
            );
          }
        })}
      </div>
    );
  };

  return (
    <div className="bg-white dark:bg-neutral-900 border border-slate-200 dark:border-neutral-800 rounded-2xl p-6 md:p-8 shadow-sm">
      <div className="grid grid-cols-1 md:grid-cols-12 gap-8 items-center">
        {/* Overall Rating Block */}
        <div className="md:col-span-5 flex flex-col items-center justify-center text-center p-4 border-b md:border-b-0 md:border-r border-slate-200 dark:border-neutral-800">
          <div className="text-6xl font-black text-slate-900 dark:text-white tracking-tight">
            {avg > 0 ? avg.toFixed(1) : '0.0'}
          </div>
          <div className="my-3">
            {renderStars(avg)}
          </div>
          <p className="text-sm text-slate-600 dark:text-neutral-400 font-semibold">
            {total > 0 ? (
              <>
                Based on <span className="font-extrabold text-slate-900 dark:text-white">{total}</span> verified {total === 1 ? 'review' : 'reviews'}
              </>
            ) : (
              'No customer ratings yet'
            )}
          </p>

          {selectedRating !== null && onSelectRating && (
            <button
              type="button"
              onClick={() => onSelectRating(null)}
              className="mt-4 inline-flex items-center gap-1.5 text-xs font-bold text-slate-900 dark:text-white hover:text-brand-600 px-3 py-1.5 rounded-full bg-slate-100 dark:bg-neutral-800 hover:bg-slate-200 dark:hover:bg-neutral-700 border border-slate-300 dark:border-neutral-700 transition-colors shadow-2xs"
            >
              <Filter className="w-3.5 h-3.5 text-brand-600 dark:text-brand-400" />
              Showing {selectedRating}-star only
              <X className="w-3.5 h-3.5 ml-0.5 text-slate-500" />
            </button>
          )}
        </div>

        {/* Breakdown Bars */}
        <div className="md:col-span-7 space-y-3">
          {[5, 4, 3, 2, 1].map((stars) => {
            const count = distribution[stars] || distribution[String(stars)] || 0;
            const pct = percentages[stars] ?? percentages[String(stars)] ?? (total > 0 ? Math.round((count / total) * 100) : 0);
            const isSelected = selectedRating === stars;

            return (
              <button
                key={stars}
                type="button"
                disabled={isLoading}
                onClick={() => onSelectRating && onSelectRating(isSelected ? null : stars)}
                className={`w-full group flex items-center gap-3.5 text-left py-1.5 px-3 rounded-xl transition-all ${
                  isSelected
                    ? 'bg-amber-50 dark:bg-amber-950/40 ring-2 ring-amber-400 dark:ring-amber-700 shadow-xs'
                    : 'hover:bg-slate-50 dark:hover:bg-neutral-800/70'
                }`}
                aria-label={`Filter by ${stars} stars, ${count} reviews (${pct}%)`}
              >
                {/* Star label */}
                <div className="flex items-center gap-1.5 w-16 shrink-0 text-xs font-bold text-slate-800 dark:text-neutral-200">
                  <span className="text-sm">{stars}</span>
                  <Star className="w-4 h-4 fill-amber-500 text-amber-500" />
                </div>

                {/* Progress bar container */}
                <div className="flex-1 h-3 bg-slate-100 dark:bg-neutral-800 rounded-full overflow-hidden border border-slate-200/60 dark:border-neutral-700">
                  <div
                    className={`h-full rounded-full transition-all duration-500 ${
                      isSelected
                        ? 'bg-amber-500 shadow-xs'
                        : 'bg-amber-400 group-hover:bg-amber-500'
                    }`}
                    style={{ width: `${Math.min(100, Math.max(0, pct))}%` }}
                  />
                </div>

                {/* Percentage */}
                <div className="w-12 text-right text-xs font-bold text-slate-900 dark:text-neutral-100 shrink-0">
                  {pct}%
                </div>

                {/* Count */}
                <div className="w-10 text-right text-xs font-semibold text-slate-600 dark:text-neutral-400 shrink-0">
                  ({count})
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
