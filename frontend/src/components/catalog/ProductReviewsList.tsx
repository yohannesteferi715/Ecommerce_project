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
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-gray-200 dark:border-neutral-800">
        {/* Star Rating Filter Pills */}
        <div className="flex items-center gap-1.5 flex-wrap">
          <span className="text-xs font-semibold text-gray-500 dark:text-neutral-400 mr-1 flex items-center gap-1">
            <Filter className="w-3.5 h-3.5" /> Filter:
          </span>
          <button
            type="button"
            onClick={() => handleRatingChange(null)}
            className={`px-3 py-1 rounded-full text-xs font-semibold transition-colors ${
              selectedRating === null
                ? 'bg-gray-900 text-white dark:bg-white dark:text-gray-900'
                : 'bg-gray-100 text-gray-700 hover:bg-gray-200 dark:bg-neutral-800 dark:text-neutral-300 dark:hover:bg-neutral-700'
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
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold transition-colors ${
                  isSelected
                    ? 'bg-amber-500 text-white shadow-xs'
                    : 'bg-gray-100 text-gray-700 hover:bg-gray-200 dark:bg-neutral-800 dark:text-neutral-300 dark:hover:bg-neutral-700'
                }`}
              >
                <span>{stars}</span>
                <Star className={`w-3 h-3 ${isSelected ? 'fill-current text-white' : 'fill-current text-amber-400'}`} />
              </button>
            );
          })}
        </div>

        {/* Sorting Dropdown */}
        <div className="flex items-center gap-2 self-end sm:self-auto">
          <label htmlFor="review-sort" className="text-xs font-semibold text-gray-500 dark:text-neutral-400 flex items-center gap-1">
            <ArrowUpDown className="w-3.5 h-3.5" /> Sort:
          </label>
          <select
            id="review-sort"
            value={ordering}
            onChange={(e) => handleSortChange(e.target.value as SortOrder)}
            className="text-xs font-semibold bg-gray-50 dark:bg-neutral-800 border border-gray-200 dark:border-neutral-700 text-gray-800 dark:text-neutral-200 rounded-lg py-1.5 px-3 focus:outline-none focus:ring-2 focus:ring-brand-500"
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
      <div className="flex items-center justify-between text-xs text-gray-500 dark:text-neutral-400">
        <span>
          Showing {reviews.length} of {totalCount} {totalCount === 1 ? 'review' : 'reviews'}
          {selectedRating !== null && ` (${selectedRating} stars only)`}
        </span>
        {isFetching && !isLoading && (
          <span className="text-brand-600 dark:text-brand-400 animate-pulse font-medium">Updating...</span>
        )}
      </div>

      {/* Loading Skeleton */}
      {isLoading ? (
        <div className="space-y-4">
          {[1, 2, 3].map((i) => (
            <div key={i} className="p-5 bg-white dark:bg-neutral-900 rounded-2xl border border-gray-100 dark:border-neutral-800 space-y-3 animate-pulse">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-full bg-gray-200 dark:bg-neutral-800" />
                  <div className="space-y-1">
                    <div className="h-4 w-28 bg-gray-200 dark:bg-neutral-800 rounded" />
                    <div className="h-3 w-16 bg-gray-100 dark:bg-neutral-800 rounded" />
                  </div>
                </div>
                <div className="h-3 w-20 bg-gray-100 dark:bg-neutral-800 rounded" />
              </div>
              <div className="h-4 w-3/4 bg-gray-200 dark:bg-neutral-800 rounded" />
              <div className="h-3 w-full bg-gray-100 dark:bg-neutral-800 rounded" />
              <div className="h-3 w-2/3 bg-gray-100 dark:bg-neutral-800 rounded" />
            </div>
          ))}
        </div>
      ) : reviews.length === 0 ? (
        /* Empty State */
        <div className="text-center py-12 px-4 bg-gray-50 dark:bg-neutral-900/40 rounded-2xl border border-dashed border-gray-200 dark:border-neutral-800">
          <MessageSquare className="w-10 h-10 text-gray-300 dark:text-neutral-600 mx-auto mb-3" />
          <h4 className="text-sm font-semibold text-gray-900 dark:text-white mb-1">
            {selectedRating !== null
              ? `No ${selectedRating}-star reviews found`
              : 'No customer reviews yet'}
          </h4>
          <p className="text-xs text-gray-500 dark:text-neutral-400 max-w-sm mx-auto mb-4">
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
                className={`p-5 bg-white dark:bg-neutral-900 rounded-2xl border transition-all ${
                  isOwnReview
                    ? 'border-brand-200 dark:border-brand-900 shadow-xs ring-1 ring-brand-100 dark:ring-brand-950'
                    : 'border-gray-200 dark:border-neutral-800 shadow-xs'
                }`}
              >
                {/* Header row: Author, Badges, Date */}
                <div className="flex items-start justify-between gap-3 mb-3">
                  <div className="flex items-center gap-3">
                    {/* User Avatar */}
                    <div className="w-9 h-9 rounded-full bg-gradient-to-br from-brand-500 to-amber-500 text-white font-bold text-sm flex items-center justify-center shrink-0 shadow-xs">
                      {userInitial}
                    </div>

                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-semibold text-sm text-gray-900 dark:text-white">
                          {rev.user_name || 'Customer'}
                        </span>

                        {isOwnReview && (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-brand-100 dark:bg-brand-950 text-brand-700 dark:text-brand-300">
                            Your Review
                          </span>
                        )}

                        {rev.verified_purchase && (
                          <span
                            className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40 px-2 py-0.5 rounded-md border border-emerald-200 dark:border-emerald-800"
                            title="Verified Purchase: Purchased and confirmed order on our store"
                          >
                            <ShieldCheck className="w-3.5 h-3.5" />
                            Verified Purchase
                          </span>
                        )}

                        {rev.status && rev.status !== 'APPROVED' && (
                          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-amber-700 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/40 px-2 py-0.5 rounded-md border border-amber-200 dark:border-amber-800">
                            <Clock className="w-3 h-3" />
                            {rev.status === 'PENDING' ? 'Pending Approval' : rev.status}
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-2 mt-0.5 text-xs text-gray-400 dark:text-neutral-500">
                        <span>Reviewed on {dateStr}</span>
                        {isEdited && <span className="italic">(edited)</span>}
                      </div>
                    </div>
                  </div>

                  {/* Actions for review author */}
                  {isOwnReview && (
                    <div className="flex items-center gap-1 shrink-0">
                      {onEditReview && (
                        <button
                          type="button"
                          onClick={() => onEditReview(rev)}
                          className="p-1.5 text-gray-400 hover:text-brand-600 hover:bg-gray-100 dark:hover:bg-neutral-800 rounded-lg transition-colors"
                          title="Edit review"
                          aria-label="Edit review"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setReviewToDelete(rev)}
                        className="p-1.5 text-gray-400 hover:text-red-600 hover:bg-gray-100 dark:hover:bg-neutral-800 rounded-lg transition-colors"
                        title="Delete review"
                        aria-label="Delete review"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  )}
                </div>

                {/* Rating Stars & Title */}
                <div className="space-y-1.5 mb-2.5">
                  <div className="flex items-center gap-1 text-amber-400" aria-label={`${rev.rating} out of 5 stars`}>
                    {[1, 2, 3, 4, 5].map((star) => (
                      <Star
                        key={star}
                        className={`w-4 h-4 ${
                          star <= rev.rating ? 'fill-current text-amber-400' : 'text-gray-200 dark:text-neutral-700'
                        }`}
                      />
                    ))}
                  </div>

                  {rev.title && (
                    <h5 className="font-bold text-sm text-gray-900 dark:text-white leading-snug">
                      {rev.title}
                    </h5>
                  )}
                </div>

                {/* Review Description */}
                <p className="text-sm text-gray-700 dark:text-neutral-300 leading-relaxed whitespace-pre-line mb-4">
                  {rev.comment}
                </p>

                {/* Helpful Actions */}
                <div className="pt-3 border-t border-gray-100 dark:border-neutral-800/80">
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
        <div className="flex items-center justify-between pt-4 border-t border-gray-200 dark:border-neutral-800">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={page <= 1 || isFetching}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            className="flex items-center gap-1"
          >
            <ChevronLeft className="w-4 h-4" />
            Previous
          </Button>

          <div className="flex items-center gap-1">
            {Array.from({ length: totalPages }).map((_, idx) => {
              const pageNum = idx + 1;
              const isCurrent = pageNum === page;
              return (
                <button
                  key={pageNum}
                  type="button"
                  disabled={isFetching}
                  onClick={() => setPage(pageNum)}
                  className={`w-8 h-8 rounded-lg text-xs font-semibold transition-colors ${
                    isCurrent
                      ? 'bg-brand-600 text-white shadow-xs'
                      : 'text-gray-700 dark:text-neutral-300 hover:bg-gray-100 dark:hover:bg-neutral-800'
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
            className="flex items-center gap-1"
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
