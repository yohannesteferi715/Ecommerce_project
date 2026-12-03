import React from 'react';
import { Star, StarHalf, Filter, X, Award, ThumbsUp } from 'lucide-react';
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

  const positiveVotes = (distribution[5] || 0) + (distribution[4] || 0);
  const recommendationRate = total > 0 ? Math.round((positiveVotes / total) * 100) : 0;

  const renderStars = (rating: number) => {
    return (
      <div className="flex items-center gap-1.5" aria-label={`Rating: ${rating.toFixed(1)} out of 5 stars`}>
        {[1, 2, 3, 4, 5].map((star) => {
          if (rating >= star) {
            return (
              <Star
                key={star}
                className="w-6 h-6 text-amber-500 fill-amber-500 drop-shadow-xs"
              />
            );
          } else if (rating >= star - 0.5) {
            return (
              <StarHalf
                key={star}
                className="w-6 h-6 text-amber-500 fill-amber-500 drop-shadow-xs"
              />
            );
          } else {
            return (
              <Star
                key={star}
                className="w-6 h-6 text-slate-300 dark:text-slate-600 fill-slate-100 dark:fill-slate-800"
              />
            );
          }
        })}
      </div>
    );
  };

  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-4 sm:p-8 shadow-sm relative overflow-hidden">
      {/* Decorative purple gradient top line */}
      <div className="absolute top-0 inset-x-0 h-1.5 bg-gradient-to-r from-purple-700 via-indigo-600 to-amber-500" />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-center">
        {/* Overall Rating Hero Card */}
        <div className="lg:col-span-5 flex flex-col items-center justify-center text-center p-3 sm:p-4 border-b lg:border-b-0 lg:border-r border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-1 text-xs font-black tracking-wider uppercase text-purple-900 dark:text-purple-300 bg-purple-50 dark:bg-purple-950/60 px-3.5 py-1 rounded-full border border-purple-200 dark:border-purple-800/80 mb-3 shadow-2xs">
            <Award className="w-3.5 h-3.5 text-purple-700 dark:text-purple-400" />
            <span>Rating Score</span>
          </div>

          <div className="flex items-baseline justify-center gap-1.5">
            <span className="text-5xl sm:text-7xl font-black text-slate-900 dark:text-slate-100 tracking-tight">
              {avg > 0 ? avg.toFixed(1) : '0.0'}
            </span>
            <span className="text-2xl font-bold text-slate-400 dark:text-slate-500">
              / 5
            </span>
          </div>

          <div className="my-3">
            {renderStars(avg)}
          </div>

          <p className="text-sm text-slate-700 dark:text-slate-300 font-semibold">
            {total > 0 ? (
              <>
                Based on <span className="font-extrabold text-slate-900 dark:text-slate-100">{total}</span> verified {total === 1 ? 'review' : 'reviews'}
              </>
            ) : (
              'No customer ratings yet'
            )}
          </p>

          {total > 0 && recommendationRate >= 50 && (
            <div className="mt-2.5 inline-flex items-center gap-1 text-xs font-bold text-emerald-800 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/60 px-2.5 py-1 rounded-full border border-emerald-300 dark:border-emerald-800">
              <ThumbsUp className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
              <span>{recommendationRate}% of customers recommend</span>
            </div>
          )}

          {selectedRating !== null && onSelectRating && (
            <button
              type="button"
              onClick={() => onSelectRating(null)}
              className="mt-4 inline-flex items-center gap-1.5 text-xs font-extrabold text-purple-900 dark:text-purple-300 hover:text-purple-700 dark:hover:text-purple-200 px-3.5 py-1.5 rounded-full bg-purple-100 dark:bg-purple-950/80 hover:bg-purple-200 dark:hover:bg-purple-900 border border-purple-300 dark:border-purple-700 transition-colors shadow-2xs"
            >
              <Filter className="w-3.5 h-3.5 text-purple-700 dark:text-purple-400" />
              Showing {selectedRating}-star only
              <X className="w-3.5 h-3.5 ml-0.5 text-purple-600 dark:text-purple-400" />
            </button>
          )}
        </div>

        {/* Rating Breakdown Bars */}
        <div className="lg:col-span-7 space-y-3">
          <div className="flex items-center justify-between pb-1 text-xs font-extrabold text-slate-800 dark:text-slate-200 uppercase tracking-wider">
            <span>Rating Breakdown</span>
            <span>Frequency</span>
          </div>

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
                className={`w-full group flex items-center gap-2 sm:gap-3.5 text-left py-2 px-2 sm:px-3 rounded-2xl transition-all ${
                  isSelected
                    ? 'bg-purple-50 dark:bg-purple-950/50 ring-2 ring-purple-600 shadow-xs'
                    : 'hover:bg-slate-50 dark:hover:bg-slate-800/60'
                }`}
                aria-label={`Filter by ${stars} stars, ${count} reviews (${pct}%)`}
              >
                {/* Star label */}
                <div className="flex items-center gap-1 sm:gap-1.5 w-11 sm:w-16 shrink-0 text-xs font-black text-slate-900 dark:text-slate-100">
                  <span className="text-sm font-extrabold">{stars}</span>
                  <Star className="w-4 h-4 fill-amber-500 text-amber-500" />
                </div>

                {/* Progress bar container */}
                <div className="flex-1 min-w-0 h-3.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden border border-slate-200/90 dark:border-slate-700 shadow-inner">
                  <div
                    className={`h-full rounded-full transition-all duration-500 ${
                      isSelected
                        ? 'bg-gradient-to-r from-purple-600 to-indigo-600 shadow-xs'
                        : 'bg-gradient-to-r from-amber-400 to-amber-500 group-hover:from-amber-500 group-hover:to-amber-600'
                    }`}
                    style={{ width: `${Math.min(100, Math.max(0, pct))}%` }}
                  />
                </div>

                {/* Percentage */}
                <div className="w-10 sm:w-12 text-right text-xs font-black text-slate-900 dark:text-slate-100 shrink-0">
                  {pct}%
                </div>

                {/* Count */}
                <div className="w-9 sm:w-10 text-right text-xs font-bold text-slate-600 dark:text-slate-400 shrink-0">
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
