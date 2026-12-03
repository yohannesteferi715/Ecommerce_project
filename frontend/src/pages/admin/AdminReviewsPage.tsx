import React, { useState, useMemo } from 'react';
import {
  MessageSquare,
  Star,
  CheckCircle2,
  Trash2,
  Search,
  RefreshCw,
  AlertCircle,
  Clock,
  Check,
  X,
  ShieldCheck,
} from 'lucide-react';
import {
  useGetAdminReviewsQuery,
  useApproveReviewMutation,
  useDeleteReviewMutation,
} from '@/services/adminApi';
import type { ProductReview } from '@/types/catalog';
import { ConfirmDialog } from '@/components/admin/ConfirmDialog';

export const AdminReviewsPage: React.FC = () => {
  const { data: reviews = [], isLoading, error, refetch } = useGetAdminReviewsQuery();

  const [approveReview, { isLoading: isApproving }] = useApproveReviewMutation();
  const [deleteReview, { isLoading: isDeleting }] = useDeleteReviewMutation();

  const [search, setSearch] = useState('');
  const [activeTab, setActiveTab] = useState<'all' | 'pending' | 'approved'>('all');
  const [selectedRating, setSelectedRating] = useState<string>('all');
  const [deleteTarget, setDeleteTarget] = useState<ProductReview | null>(null);

  // Tab counts
  const counts = useMemo(() => {
    let pending = 0;
    let approved = 0;
    reviews.forEach((r) => {
      if (r.is_approved) approved++;
      else pending++;
    });
    return { all: reviews.length, pending, approved };
  }, [reviews]);

  // Filtered reviews
  const filteredReviews = useMemo(() => {
    return reviews.filter((r) => {
      const matchesSearch =
        (r.user_name && r.user_name.toLowerCase().includes(search.toLowerCase())) ||
        (r.comment && r.comment.toLowerCase().includes(search.toLowerCase())) ||
        String(r.product).includes(search);

      const matchesTab =
        activeTab === 'all'
          ? true
          : activeTab === 'pending'
          ? !r.is_approved
          : r.is_approved;

      const matchesRating =
        selectedRating === 'all' || r.rating === parseInt(selectedRating, 10);

      return matchesSearch && matchesTab && matchesRating;
    });
  }, [reviews, search, activeTab, selectedRating]);

  const handleToggleApproval = async (review: ProductReview) => {
    try {
      await approveReview({
        id: review.id,
        is_approved: !review.is_approved,
      }).unwrap();
    } catch (err: any) {
      alert(err?.data?.detail || 'Failed to update review status.');
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deleteReview(deleteTarget.id).unwrap();
      setDeleteTarget(null);
    } catch (err: any) {
      alert(err?.data?.detail || 'Failed to delete review.');
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-neutral-900 dark:text-neutral-100">
            Customer Reviews
          </h1>
          <p className="text-sm text-neutral-500 dark:text-neutral-400 mt-1">
            Moderate incoming product ratings and feedback before or after publication.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => refetch()}
            className="p-2 rounded-lg border border-neutral-300 dark:border-neutral-700 text-neutral-600 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition"
            title="Refresh reviews"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1 border-b border-neutral-200 dark:border-neutral-800">
        <button
          onClick={() => setActiveTab('all')}
          className={`flex items-center gap-2 px-3.5 py-2 text-sm font-medium rounded-lg whitespace-nowrap transition ${
            activeTab === 'all'
              ? 'bg-primary-50 dark:bg-primary-950/60 text-primary-700 dark:text-primary-300'
              : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-100 hover:bg-neutral-100 dark:hover:bg-neutral-800/50'
          }`}
        >
          <span>All Reviews</span>
          <span className="text-xs px-2 py-0.5 rounded-full bg-neutral-200/70 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-400">
            {counts.all}
          </span>
        </button>

        <button
          onClick={() => setActiveTab('pending')}
          className={`flex items-center gap-2 px-3.5 py-2 text-sm font-medium rounded-lg whitespace-nowrap transition ${
            activeTab === 'pending'
              ? 'bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-400'
              : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-100 hover:bg-neutral-100 dark:hover:bg-neutral-800/50'
          }`}
        >
          <span>Pending Moderation</span>
          <span
            className={`text-xs px-2 py-0.5 rounded-full font-bold ${
              counts.pending > 0
                ? 'bg-amber-500 text-white'
                : 'bg-neutral-200/70 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-400'
            }`}
          >
            {counts.pending}
          </span>
        </button>

        <button
          onClick={() => setActiveTab('approved')}
          className={`flex items-center gap-2 px-3.5 py-2 text-sm font-medium rounded-lg whitespace-nowrap transition ${
            activeTab === 'approved'
              ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400'
              : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-100 hover:bg-neutral-100 dark:hover:bg-neutral-800/50'
          }`}
        >
          <span>Approved</span>
          <span className="text-xs px-2 py-0.5 rounded-full bg-neutral-200/70 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-400">
            {counts.approved}
          </span>
        </button>
      </div>

      {/* Filter / Search Bar */}
      <div className="bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl p-4 shadow-sm flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by reviewer name, comment text..."
            className="w-full pl-9 pr-4 py-2 text-sm rounded-lg border border-neutral-300 dark:border-neutral-700 bg-transparent text-neutral-900 dark:text-neutral-100 placeholder-neutral-400 focus:outline-none focus:ring-2 focus:ring-primary-500"
          />
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto">
          <select
            value={selectedRating}
            onChange={(e) => setSelectedRating(e.target.value)}
            className="w-full sm:w-auto text-sm rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-neutral-900 dark:text-neutral-100 px-3 py-2 focus:outline-none focus:ring-2 focus:ring-primary-500"
          >
            <option value="all">All Ratings</option>
            <option value="5">5 Stars</option>
            <option value="4">4 Stars</option>
            <option value="3">3 Stars</option>
            <option value="2">2 Stars</option>
            <option value="1">1 Star</option>
          </select>
        </div>
      </div>

      {/* Reviews Content */}
      <div className="bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl shadow-sm overflow-hidden">
        {isLoading ? (
          <div className="p-12 text-center">
            <RefreshCw className="w-8 h-8 animate-spin mx-auto text-primary-500 mb-2" />
            <p className="text-sm text-neutral-500 dark:text-neutral-400">Loading reviews...</p>
          </div>
        ) : error ? (
          <div className="p-8 text-center text-red-600 dark:text-red-400">
            <AlertCircle className="w-8 h-8 mx-auto mb-2" />
            <p className="text-sm font-medium">Failed to load customer reviews.</p>
          </div>
        ) : filteredReviews.length === 0 ? (
          <div className="p-12 text-center">
            <MessageSquare className="w-12 h-12 mx-auto text-neutral-300 dark:text-neutral-600 mb-3" />
            <h3 className="text-base font-semibold text-neutral-800 dark:text-neutral-200">
              No reviews found
            </h3>
            <p className="text-sm text-neutral-500 dark:text-neutral-400 mt-1 max-w-sm mx-auto">
              {search || selectedRating !== 'all' || activeTab !== 'all'
                ? 'Try adjusting your filters.'
                : 'Customer ratings and feedback on your store will appear here.'}
            </p>
          </div>
        ) : (
          <div className="divide-y divide-neutral-200 dark:divide-neutral-800">
            {filteredReviews.map((review) => {
              const dateFormatted = review.created_at
                ? new Date(review.created_at).toLocaleDateString('en-US', {
                    month: 'short',
                    day: 'numeric',
                    year: 'numeric',
                  })
                : '—';

              return (
                <div
                  key={review.id}
                  className="p-4 sm:p-5 hover:bg-neutral-50/50 dark:hover:bg-neutral-800/40 transition flex flex-col sm:flex-row sm:items-start justify-between gap-4"
                >
                  <div className="space-y-2 flex-1 min-w-0">
                    {/* Reviewer & Rating Header */}
                    <div className="flex items-center gap-2.5 sm:gap-3 flex-wrap">
                      <div className="w-8 h-8 rounded-full bg-primary-100 dark:bg-primary-950/60 text-primary-700 dark:text-primary-300 flex items-center justify-center font-bold text-xs uppercase shrink-0">
                        {review.user_name ? review.user_name.charAt(0) : 'U'}
                      </div>
                      <div className="min-w-0 flex flex-wrap items-baseline gap-x-2">
                        <span className="font-semibold text-sm text-neutral-900 dark:text-neutral-100 break-words">
                          {review.user_name || `User #${review.user}`}
                        </span>
                        <span className="text-xs text-neutral-400">
                          on Product #{review.product}
                        </span>
                      </div>

                      <div className="flex items-center gap-1 text-amber-500 sm:ml-0">
                        {Array.from({ length: 5 }).map((_, i) => (
                          <Star
                            key={i}
                            className={`w-4 h-4 ${
                              i < review.rating
                                ? 'fill-amber-400 text-amber-400'
                                : 'text-neutral-300 dark:text-neutral-700'
                            }`}
                          />
                        ))}
                      </div>

                      <div className="text-xs text-neutral-400 flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5 shrink-0" />
                        <span>{dateFormatted}</span>
                      </div>
                    </div>

                    {/* Review Title & Comment Body */}
                    {review.title && (
                      <h4 className="font-semibold text-sm text-neutral-900 dark:text-neutral-100 pl-0 sm:pl-11 break-words">
                        {review.title}
                      </h4>
                    )}
                    <p className="text-sm text-neutral-700 dark:text-neutral-300 pl-0 sm:pl-11 italic break-words">
                      "{review.comment}"
                    </p>

                    {/* Status Badge */}
                    <div className="pl-0 sm:pl-11 pt-1 flex items-center gap-2 flex-wrap">
                      {review.verified_purchase && (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800">
                          <ShieldCheck className="w-3 h-3" />
                          Verified Purchase
                        </span>
                      )}
                      {review.is_approved ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400">
                          <CheckCircle2 className="w-3 h-3" />
                          Approved & Visible on Store
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-400">
                          <Clock className="w-3 h-3" />
                          Pending Moderation
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="flex items-center gap-2 sm:self-center shrink-0">
                    <button
                      onClick={() => handleToggleApproval(review)}
                      disabled={isApproving}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                        review.is_approved
                          ? 'border border-neutral-300 dark:border-neutral-700 text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800'
                          : 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm'
                      }`}
                    >
                      {review.is_approved ? (
                        <>
                          <X className="w-3.5 h-3.5" />
                          Hide
                        </>
                      ) : (
                        <>
                          <Check className="w-3.5 h-3.5" />
                          Approve
                        </>
                      )}
                    </button>

                    <button
                      onClick={() => setDeleteTarget(review)}
                      disabled={isDeleting}
                      className="p-1.5 rounded-lg text-neutral-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30 transition"
                      title="Delete review"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Delete Confirmation Dialog */}
      <ConfirmDialog
        isOpen={!!deleteTarget}
        title="Delete Customer Review"
        message="Are you sure you want to permanently remove this review? This action cannot be undone."
        confirmText={isDeleting ? 'Deleting...' : 'Delete Review'}
        variant="danger"
        isLoading={isDeleting}
        onConfirm={handleConfirmDelete}
        onClose={() => setDeleteTarget(null)}
      />
    </div>
  );
};
