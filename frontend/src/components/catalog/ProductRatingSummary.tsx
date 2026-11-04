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
      <div className="flex items-center gap-0.5 text-amber-400" aria-label={`Rating: ${rating.toFixed(1)} out of 5 stars`}>
        {[1, 2, 3, 4, 5].map((star) => {
          if (rating >= star) {
            return <Star key={star} className="w-5 h-5 fill-current text-amber-400" />;
          } else if (rating >= star - 0.5) {
            return <StarHalf key={star} className="w-5 h-5 fill-current text-amber-400" />;
          } else {
            return <Star key={star} className="w-5 h-5 text-gray-200 dark:text-neutral-700" />;
          }
        })}
      </div>
    );
  };

  return (
    <div className="bg-white dark:bg-neutral-900 border border-gray-200 dark:border-neutral-800 rounded-2xl p-6 shadow-xs">
      <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
        {/* Overall Rating Block */}
        <div className="md:col-span-5 flex flex-col items-center justify-center text-center p-4 border-b md:border-b-0 md:border-r border-gray-100 dark:border-neutral-800">
          <div className="text-5xl font-extrabold text-gray-900 dark:text-white tracking-tight">
            {avg > 0 ? avg.toFixed(1) : '0.0'}
          </div>
          <div className="my-2">
            {renderStars(avg)}
          </div>
          <p className="text-sm text-gray-500 dark:text-neutral-400 font-medium">
            {total > 0 ? (
              <>Based on <span className="font-semibold text-gray-800 dark:text-neutral-200">{total}</span> verified {total === 1 ? 'review' : 'reviews'}</>
            ) : (
              'No customer ratings yet'
            )}
          </p>

          {selectedRating !== null && onSelectRating && (
            <button
              type="button"
              onClick={() => onSelectRating(null)}
              className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-brand-600 dark:text-brand-400 hover:text-brand-700 px-2.5 py-1 rounded-full bg-brand-50 dark:bg-brand-950/40 border border-brand-200 dark:border-brand-900 transition-colors"
            >
              <Filter className="w-3 h-3" />
              Showing {selectedRating}-star only
              <X className="w-3 h-3 ml-0.5" />
            </button>
          )}
        </div>

        {/* Breakdown Bars */}
        <div className="md:col-span-7 space-y-2.5">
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
                className={`w-full group flex items-center gap-3 text-left py-1 px-2 rounded-lg transition-all ${
                  isSelected
                    ? 'bg-amber-50 dark:bg-amber-950/30 ring-1 ring-amber-300 dark:ring-amber-800'
                    : 'hover:bg-gray-50 dark:hover:bg-neutral-800/60'
                }`}
                aria-label={`Filter by ${stars} stars, ${count} reviews (${pct}%)`}
              >
                <div className="flex items-center gap-1 w-14 shrink-0 text-xs font-semibold text-gray-700 dark:text-neutral-300">
                  <span>{stars}</span>
                  <Star className="w-3.5 h-3.5 fill-current text-amber-400" />
                </div>

                <div className="flex-1 h-2.5 bg-gray-100 dark:bg-neutral-800 rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-500 ${
                      isSelected
                        ? 'bg-amber-500'
                        : 'bg-amber-400 group-hover:bg-amber-500'
                    }`}
                    style={{ width: `${Math.min(100, Math.max(0, pct))}%` }}
                  />
                </div>

                <div className="w-12 text-right text-xs font-medium text-gray-500 dark:text-neutral-400 shrink-0">
                  {pct}%
                </div>

                <div className="w-8 text-right text-xs text-gray-400 dark:text-neutral-500 shrink-0">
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
