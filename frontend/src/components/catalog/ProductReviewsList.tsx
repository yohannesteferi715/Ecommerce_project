import React, { useState } from 'react';
import {
  Star,
  ShieldCheck,
  Clock,
  ArrowUpDown,
  Filter,
  Pencil,
  Trash2,
  MessageSquare,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import {
  useGetProductReviewsQuery,
  useDeleteProductReviewMutation,
} from '@/services/catalogApi';
import type { ProductReview } from '@/types/catalog';
import { ReviewHelpfulActions } from './ReviewHelpfulActions';
import { ConfirmDialog } from '@/components/admin/ConfirmDialog';
import { Button } from '@/components/ui/Button';

interface ProductReviewsListProps {
  productId: number;
  currentUserId?: number;
  isAuthenticated?: boolean;
  selectedRating: number | null;
  onSelectRating: (rating: number | null) => void;
  onEditReview?: (review: ProductReview) => void;
}

type SortOrder = 'newest' | 'oldest' | 'highest_rating' | 'lowest_rating' | 'most_helpful';

export const ProductReviewsList: React.FC<ProductReviewsListProps> = ({
  productId,
  currentUserId,
  isAuthenticated = false,
  selectedRating,
  onSelectRating,
  onEditReview,
}) => {
  const [page, setPage] = useState<number>(1);
  const [ordering, setOrdering] = useState<SortOrder>('newest');
  const [reviewToDelete, setReviewToDelete] = useState<ProductReview | null>(null);

  const {
    data,
    isLoading,
    isFetching,
  } = useGetProductReviewsQuery({
    productId,
    page,
    page_size: 10,
    rating: selectedRating || undefined,
    ordering,
  });

  const [deleteProductReview, { isLoading: isDeleting }] = useDeleteProductReviewMutation();

  const reviews = data?.results || [];
  const totalCount = data?.count || 0;
  const totalPages = Math.ceil(totalCount / 10);

  const handleRatingChange = (newRating: number | null) => {
    onSelectRating(newRating);
    setPage(1);
  };

  const handleSortChange = (newOrder: SortOrder) => {
    setOrdering(newOrder);
    setPage(1);
  };

  const handleConfirmDelete = async () => {
    if (!reviewToDelete) return;
    try {
      await deleteProductReview(reviewToDelete.id).unwrap();
      setReviewToDelete(null);
    } catch (err: any) {
      alert(err?.data?.detail || 'Failed to delete review.');
    }
  };

  return (
    <div className="space-y-6">
      {/* Controls Bar: Filters and Sorting */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200 dark:border-neutral-800">
        {/* Star Rating Filter Pills */}
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-xs font-extrabold text-slate-800 dark:text-neutral-200 mr-1 flex items-center gap-1.5">
            <Filter className="w-3.5 h-3.5 text-purple-700 dark:text-purple-400" /> Filter:
          </span>
          <button
            type="button"
            onClick={() => handleRatingChange(null)}
            className={`px-3.5 py-1.5 rounded-full text-xs font-extrabold transition-all ${
              selectedRating === null
                ? 'bg-purple-700 text-white shadow-xs'
                : 'bg-white text-slate-800 hover:bg-purple-50 hover:text-purple-700 hover:border-purple-300 dark:bg-neutral-800 dark:text-neutral-200 dark:hover:bg-neutral-700 border border-slate-300 dark:border-neutral-700 shadow-2xs'
            }`}
          >
            All
          </button>
          {[5, 4, 3, 2, 1].map((stars) => {
            const isSelected = selectedRating === stars;
            return (
              <button
                key={stars}
                type="button"
                onClick={() => handleRatingChange(isSelected ? null : stars)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-extrabold transition-all ${
                  isSelected
                    ? 'bg-purple-700 text-white shadow-xs border border-purple-700'
                    : 'bg-white text-slate-800 hover:bg-purple-50 hover:text-purple-700 hover:border-purple-300 dark:bg-neutral-800 dark:text-neutral-200 dark:hover:bg-neutral-700 border border-slate-300 dark:border-neutral-700 shadow-2xs'
                }`}
              >
                <span>{stars}</span>
                <Star className={`w-3.5 h-3.5 ${isSelected ? 'fill-amber-300 text-amber-300' : 'fill-amber-500 text-amber-500'}`} />
              </button>
            );
          })}
        </div>

        {/* Sorting Dropdown */}
        <div className="flex items-center gap-2 self-end sm:self-auto">
          <label htmlFor="review-sort" className="text-xs font-extrabold text-slate-800 dark:text-neutral-200 flex items-center gap-1.5">
            <ArrowUpDown className="w-3.5 h-3.5 text-purple-700 dark:text-purple-400" /> Sort:
          </label>
          <select
            id="review-sort"
            value={ordering}
            onChange={(e) => handleSortChange(e.target.value as SortOrder)}
            className="text-xs font-bold bg-white dark:bg-neutral-900 border border-slate-300 dark:border-neutral-700 text-slate-900 dark:text-white rounded-lg py-1.5 px-3 shadow-2xs focus:outline-none focus:border-purple-600 focus:ring-1 focus:ring-purple-500"
          >
            <option value="newest">Most Recent</option>
            <option value="oldest">Oldest</option>
            <option value="highest_rating">Highest Rating</option>
            <option value="lowest_rating">Lowest Rating</option>
            <option value="most_helpful">Most Helpful</option>
          </select>
        </div>
      </div>

      {/* Review Count Info */}
      <div className="flex items-center justify-between text-xs font-bold text-slate-700 dark:text-neutral-300">
        <span>
          Showing {reviews.length} of {totalCount} {totalCount === 1 ? 'review' : 'reviews'}
          {selectedRating !== null && ` (${selectedRating} stars only)`}
        </span>
        {isFetching && !isLoading && (
          <span className="text-purple-700 dark:text-purple-400 animate-pulse font-extrabold">Updating...</span>
        )}
      </div>

      {/* Loading Skeleton */}
      {isLoading ? (
        <div className="space-y-4">
          {[1, 2, 3].map((i) => (
            <div key={i} className="p-6 bg-white dark:bg-neutral-900 rounded-2xl border border-slate-200 dark:border-neutral-800 space-y-3.5 animate-pulse shadow-sm">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-slate-200 dark:bg-neutral-800" />
                  <div className="space-y-1.5">
                    <div className="h-4 w-32 bg-slate-200 dark:bg-neutral-800 rounded" />
                    <div className="h-3 w-20 bg-slate-100 dark:bg-neutral-800 rounded" />
                  </div>
                </div>
                <div className="h-3 w-24 bg-slate-100 dark:bg-neutral-800 rounded" />
              </div>
              <div className="h-4 w-3/4 bg-slate-200 dark:bg-neutral-800 rounded" />
              <div className="h-3 w-full bg-slate-100 dark:bg-neutral-800 rounded" />
              <div className="h-3 w-2/3 bg-slate-100 dark:bg-neutral-800 rounded" />
            </div>
          ))}
        </div>
      ) : reviews.length === 0 ? (
        /* Empty State */
        <div className="text-center py-12 px-4 bg-slate-50 dark:bg-neutral-900/60 rounded-2xl border-2 border-dashed border-slate-300 dark:border-neutral-700">
          <MessageSquare className="w-12 h-12 text-purple-400 dark:text-purple-600 mx-auto mb-3" />
          <h4 className="text-base font-extrabold text-slate-900 dark:text-white mb-1">
            {selectedRating !== null
              ? `No ${selectedRating}-star reviews found`
              : 'No customer reviews yet'}
          </h4>
          <p className="text-xs font-semibold text-slate-600 dark:text-neutral-400 max-w-sm mx-auto mb-4">
            {selectedRating !== null
              ? 'Try selecting a different rating or view all reviews for this product.'
              : 'Be the first verified customer to share feedback on this product!'}
          </p>
          {selectedRating !== null && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => handleRatingChange(null)}
              className="border-purple-300 text-purple-800 font-bold hover:bg-purple-50"
            >
              Clear Rating Filter
            </Button>
          )}
        </div>
      ) : (
        /* Reviews List */
        <div className="space-y-4">
          {reviews.map((rev) => {
            const isOwnReview = Boolean(currentUserId && rev.user === currentUserId);
            const userInitial = (rev.user_name || 'C').charAt(0).toUpperCase();
            const dateStr = new Date(rev.created_at).toLocaleDateString(undefined, {
              year: 'numeric',
              month: 'short',
              day: 'numeric',
            });
            const isEdited =
              rev.updated_at &&
              new Date(rev.updated_at).getTime() - new Date(rev.created_at).getTime() > 60000;

            return (
              <div
                key={rev.id}
                className={`p-6 bg-white dark:bg-neutral-900 rounded-2xl border transition-all ${
                  isOwnReview
                    ? 'border-2 border-purple-500 ring-4 ring-purple-50 dark:ring-purple-950/40 shadow-sm'
                    : 'border border-slate-200 dark:border-neutral-800 shadow-sm hover:border-slate-300 dark:hover:border-neutral-700'
                }`}
              >
                {/* Header row: Author, Badges, Date */}
                <div className="flex items-start justify-between gap-3 mb-3.5">
                  <div className="flex items-center gap-3.5">
                    {/* User Avatar */}
                    <div className="w-10 h-10 rounded-full bg-gradient-to-br from-purple-800 to-indigo-900 text-white font-extrabold text-sm flex items-center justify-center shrink-0 shadow-xs border border-purple-700/50">
                      {userInitial}
                    </div>

                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-extrabold text-base text-slate-900 dark:text-white">
                          {rev.user_name || 'Customer'}
                        </span>

                        {isOwnReview && (
                          <span className="px-2.5 py-0.5 rounded-full text-[11px] font-extrabold bg-purple-100 dark:bg-purple-950 text-purple-900 dark:text-purple-300 border border-purple-300 dark:border-purple-800 shadow-2xs">
                            Your Review
                          </span>
                        )}

                        {rev.verified_purchase && (
                          <span
                            className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-900 dark:text-emerald-200 bg-emerald-50 dark:bg-emerald-950/50 px-2.5 py-1 rounded-md border border-emerald-300 dark:border-emerald-800 shadow-2xs"
                            title="Verified Purchase: Purchased and confirmed order on our store"
                          >
                            <ShieldCheck className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400 fill-emerald-100 dark:fill-emerald-950" />
                            Verified Purchase
                          </span>
                        )}

                        {rev.status && rev.status !== 'APPROVED' && (
                          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-900 dark:text-amber-200 bg-amber-50 dark:bg-amber-950/50 px-2.5 py-1 rounded-md border border-amber-300 dark:border-amber-800 shadow-2xs">
                            <Clock className="w-3.5 h-3.5 text-amber-700 dark:text-amber-400" />
                            {rev.status === 'PENDING' ? 'Pending Approval' : rev.status}
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-2 mt-1 text-xs font-semibold text-slate-500 dark:text-neutral-400">
                        <span>Reviewed on {dateStr}</span>
                        {isEdited && <span className="text-slate-400 italic">(edited)</span>}
                      </div>
                    </div>
                  </div>

                  {/* Actions for review author */}
                  {isOwnReview && (
                    <div className="flex items-center gap-1.5 shrink-0">
                      {onEditReview && (
                        <button
                          type="button"
                          onClick={() => onEditReview(rev)}
                          className="p-2 text-slate-600 hover:text-purple-700 hover:bg-purple-50 dark:text-neutral-400 dark:hover:text-white dark:hover:bg-neutral-800 rounded-lg transition-colors border border-slate-200 dark:border-neutral-700 shadow-2xs"
                          title="Edit review"
                          aria-label="Edit review"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setReviewToDelete(rev)}
                        className="p-2 text-slate-600 hover:text-red-600 hover:bg-red-50 dark:text-neutral-400 dark:hover:text-red-400 dark:hover:bg-red-950/30 rounded-lg transition-colors border border-slate-200 dark:border-neutral-700 shadow-2xs"
                        title="Delete review"
                        aria-label="Delete review"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </div>

                {/* Rating Stars & Title */}
                <div className="space-y-1.5 mb-3">
                  <div className="flex items-center gap-2">
                    <div className="flex items-center gap-1 text-amber-500" aria-label={`${rev.rating} out of 5 stars`}>
                      {[1, 2, 3, 4, 5].map((star) => (
                        <Star
                          key={star}
                          className={`w-4 h-4 ${
                            star <= rev.rating
                              ? 'fill-amber-500 text-amber-500 drop-shadow-2xs'
                              : 'text-slate-200 fill-slate-100 dark:text-neutral-700 dark:fill-neutral-800'
                          }`}
                        />
                      ))}
                    </div>
                    <span className="text-xs font-extrabold text-amber-900 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/50 px-2 py-0.5 rounded border border-amber-200 dark:border-amber-800">
                      {rev.rating}.0
                    </span>
                  </div>

                  {rev.title && (
                    <h5 className="font-extrabold text-base text-slate-900 dark:text-white leading-snug">
                      {rev.title}
                    </h5>
                  )}
                </div>

                {/* Review Description */}
                <p className="text-sm font-normal text-slate-800 dark:text-neutral-200 leading-relaxed whitespace-pre-line mb-4">
                  {rev.comment}
                </p>

                {/* Helpful Actions */}
                <div className="pt-3.5 border-t border-slate-200 dark:border-neutral-800">
                  <ReviewHelpfulActions
                    reviewId={rev.id}
                    helpfulVotes={rev.helpful_votes || 0}
                    unhelpfulVotes={rev.unhelpful_votes || 0}
                    userVote={rev.user_vote}
                    isOwnReview={isOwnReview}
                    isAuthenticated={isAuthenticated}
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Pagination Controls */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between pt-5 border-t border-slate-200 dark:border-neutral-800">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={page <= 1 || isFetching}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            className="flex items-center gap-1.5 border-slate-300 text-slate-800 font-bold hover:bg-slate-50"
          >
            <ChevronLeft className="w-4 h-4" />
            Previous
          </Button>

          <div className="flex items-center gap-1.5">
            {Array.from({ length: totalPages }).map((_, idx) => {
              const pageNum = idx + 1;
              const isCurrent = pageNum === page;
              return (
                <button
                  key={pageNum}
                  type="button"
                  disabled={isFetching}
                  onClick={() => setPage(pageNum)}
                  className={`w-9 h-9 rounded-xl text-xs font-black transition-all ${
                    isCurrent
                      ? 'bg-purple-700 text-white shadow-sm'
                      : 'bg-white dark:bg-neutral-800 border border-slate-300 dark:border-neutral-700 text-slate-800 dark:text-neutral-200 hover:bg-purple-50 hover:text-purple-700 shadow-2xs'
                  }`}
                  aria-label={`Page ${pageNum}`}
                  aria-current={isCurrent ? 'page' : undefined}
                >
                  {pageNum}
                </button>
              );
            })}
          </div>

          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={page >= totalPages || isFetching}
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            className="flex items-center gap-1.5 border-slate-300 text-slate-800 font-bold hover:bg-slate-50"
          >
            Next
            <ChevronRight className="w-4 h-4" />
          </Button>
        </div>
      )}

      {/* Delete Review Confirm Dialog */}
      <ConfirmDialog
        isOpen={Boolean(reviewToDelete)}
        title="Delete Your Review"
        message="Are you sure you want to delete your review? Once removed, you can submit a new review anytime if eligible."
        confirmText="Delete Review"
        variant="danger"
        isLoading={isDeleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setReviewToDelete(null)}
      />
    </div>
  );
};
