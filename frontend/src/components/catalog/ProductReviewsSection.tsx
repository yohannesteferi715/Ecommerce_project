import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CheckCircle2,
  ShieldCheck,
  Package,
  Pencil,
  Plus,
  X,
} from 'lucide-react';
import type { ProductReview } from '@/types/catalog';
import {
  useGetProductRatingSummaryQuery,
  useGetProductReviewEligibilityQuery,
} from '@/services/catalogApi';
import { useAppSelector } from '@/store/hooks';
import { selectCurrentUser, selectIsAuthenticated } from '@/store/slices/authSlice';
import { Button } from '@/components/ui/Button';
import { ProductRatingSummary } from './ProductRatingSummary';
import { ProductReviewForm } from './ProductReviewForm';
import { ProductReviewsList } from './ProductReviewsList';

interface ProductReviewsSectionProps {
  productId: number;
  reviews?: ProductReview[];
  averageRating?: number | null;
  totalReviews?: number;
}

export const ProductReviewsSection: React.FC<ProductReviewsSectionProps> = ({
  productId,
  averageRating = 0,
  totalReviews = 0,
}) => {
  const isAuthenticated = useAppSelector(selectIsAuthenticated);
  const currentUser = useAppSelector(selectCurrentUser);

  const [isWritingReview, setIsWritingReview] = useState(false);
  const [editingReview, setEditingReview] = useState<ProductReview | null>(null);
  const [selectedRating, setSelectedRating] = useState<number | null>(null);
  const [showSubmittedSuccess, setShowSubmittedSuccess] = useState(false);

  // Live queries for rating summary and eligibility
  const {
    data: ratingSummary,
    isLoading: isLoadingSummary,
  } = useGetProductRatingSummaryQuery(productId);

  const {
    data: eligibility,
  } = useGetProductReviewEligibilityQuery(productId, {
    skip: !isAuthenticated,
  });

  const handleFormSuccess = () => {
    setIsWritingReview(false);
    setEditingReview(null);
    setShowSubmittedSuccess(true);
    setTimeout(() => {
      setShowSubmittedSuccess(false);
    }, 8000);
  };

  const handleEditClick = (review: ProductReview) => {
    setEditingReview(review);
    setIsWritingReview(true);
    // Smooth scroll to form
    const formElement = document.getElementById('review-form-anchor');
    if (formElement) {
      formElement.scrollIntoView({ behavior: 'smooth' });
    }
  };

  return (
    <section className="space-y-8 pt-12 border-t-2 border-slate-200 dark:border-slate-800" aria-labelledby="reviews-heading">
      {/* Section Header - Styled with purple as requested */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h3 id="reviews-heading" className="text-2xl md:text-3xl font-black tracking-tight text-purple-900 dark:text-purple-300">
            Customer Reviews & Ratings
          </h3>
          <p className="text-sm font-bold text-purple-700 dark:text-purple-400 mt-1">
            Real feedback from verified purchasers to help inform your decision.
          </p>
        </div>

        {/* Action Button: Write a Review */}
        {isAuthenticated && eligibility?.can_review && !isWritingReview && (
          <Button
            type="button"
            variant="primary"
            size="md"
            onClick={() => setIsWritingReview(true)}
            className="flex items-center gap-2 self-start sm:self-auto font-bold shadow-xs px-5 bg-purple-700 hover:bg-purple-800 text-white border-purple-700"
          >
            <Plus className="w-4 h-4" />
            Write a Review
          </Button>
        )}
      </div>

      {/* Submitted Notice Banner */}
      {showSubmittedSuccess && (
        <div className="flex items-start gap-3.5 p-4 sm:p-5 bg-emerald-50 dark:bg-emerald-950/50 border-2 border-emerald-400 dark:border-emerald-700 rounded-2xl text-emerald-950 dark:text-emerald-200 text-sm shadow-sm animate-fadeIn">
          <CheckCircle2 className="w-5 h-5 flex-shrink-0 text-emerald-700 dark:text-emerald-400 mt-0.5" />
          <div className="space-y-1 min-w-0 flex-1">
            <h5 className="font-extrabold text-base text-emerald-900 dark:text-emerald-200">Review Submitted Successfully!</h5>
            <p className="text-xs font-semibold text-emerald-800 dark:text-emerald-300">
              Thank you for sharing your experience. Your review has been received and will appear publicly once verified by moderation.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowSubmittedSuccess(false)}
            className="ml-auto shrink-0 text-emerald-700 dark:text-emerald-400 hover:text-emerald-900 dark:hover:text-emerald-200 p-1"
            aria-label="Dismiss notice"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Professional Rating Breakdown & Distribution Summary */}
      <ProductRatingSummary
        summary={ratingSummary}
        averageRating={averageRating}
        totalReviews={totalReviews}
        selectedRating={selectedRating}
        onSelectRating={setSelectedRating}
        isLoading={isLoadingSummary}
      />

      {/* Review Form Anchor */}
      <div id="review-form-anchor" />

      {/* Review Form Area (Create or Edit) */}
      {(isWritingReview || editingReview) && (
        <ProductReviewForm
          productId={productId}
          initialReview={
            editingReview ||
            (eligibility?.existing_review
              ? {
                  id: eligibility.existing_review.id,
                  rating: eligibility.existing_review.rating,
                  title: eligibility.existing_review.title,
                  comment: eligibility.existing_review.comment,
                }
              : null)
          }
          isEditing={Boolean(editingReview || eligibility?.existing_review)}
          onSuccess={handleFormSuccess}
          onCancel={() => {
            setIsWritingReview(false);
            setEditingReview(null);
          }}
        />
      )}

      {/* Eligibility State Banners (when form is not open) */}
      {!isWritingReview && !editingReview && (
        <>
          {/* 1. Guest user */}
          {!isAuthenticated && (
            <div className="p-4 sm:p-6 bg-white dark:bg-slate-900 rounded-2xl border border-slate-300 dark:border-slate-800 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 shadow-sm">
              <div className="space-y-1 min-w-0 flex-1">
                <h4 className="text-base font-extrabold text-slate-900 dark:text-slate-100">
                  Have you purchased this product?
                </h4>
                <p className="text-xs font-semibold text-slate-600 dark:text-slate-400">
                  Please sign in to verify your purchase and submit your review.
                </p>
              </div>
              <Link to="/login" className="shrink-0">
                <Button variant="primary" size="sm" className="whitespace-nowrap font-bold shadow-2xs px-5 bg-purple-700 hover:bg-purple-800 text-white border-purple-700">
                  Sign In to Review
                </Button>
              </Link>
            </div>
          )}

          {/* 2. Authenticated user who already reviewed */}
          {isAuthenticated && eligibility?.reason === 'ALREADY_REVIEWED' && (
            <div className="p-4 sm:p-6 bg-purple-50 dark:bg-purple-950/40 rounded-2xl border-2 border-purple-200 dark:border-purple-800/70 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 shadow-sm">
              <div className="flex items-start gap-3.5 min-w-0 flex-1">
                <CheckCircle2 className="w-5 h-5 text-purple-700 dark:text-purple-400 shrink-0 mt-0.5" />
                <div className="min-w-0 flex-1">
                  <h4 className="text-base font-extrabold text-purple-950 dark:text-purple-200 flex flex-wrap items-center gap-2">
                    You have reviewed this product
                    {eligibility.existing_review?.status && eligibility.existing_review.status !== 'APPROVED' && (
                      <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-amber-100 dark:bg-amber-950 text-amber-900 dark:text-amber-300 border border-amber-300 dark:border-amber-800">
                        {eligibility.existing_review.status === 'PENDING'
                          ? 'Pending Approval'
                          : eligibility.existing_review.status}
                      </span>
                    )}
                  </h4>
                  <p className="text-xs font-semibold text-purple-900 dark:text-purple-300 mt-1">
                    Your feedback is saved. You may update or edit your review anytime.
                  </p>
                </div>
              </div>
              {eligibility.existing_review && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    if (eligibility.existing_review) {
                      setEditingReview({
                        id: eligibility.existing_review.id,
                        product: productId,
                        user: currentUser?.id || 0,
                        user_name: currentUser?.full_name || 'You',
                        rating: eligibility.existing_review.rating,
                        title: eligibility.existing_review.title,
                        comment: eligibility.existing_review.comment,
                        status: eligibility.existing_review.status,
                        is_approved: eligibility.existing_review.status === 'APPROVED',
                        created_at: eligibility.existing_review.created_at,
                        updated_at: eligibility.existing_review.created_at,
                      });
                      setIsWritingReview(true);
                    }
                  }}
                  className="flex items-center gap-2 shrink-0 bg-white dark:bg-slate-800 text-purple-900 dark:text-purple-300 border-2 border-purple-400 dark:border-purple-600 font-bold hover:bg-purple-50 dark:hover:bg-slate-700 shadow-2xs"
                >
                  <Pencil className="w-3.5 h-3.5 text-purple-700 dark:text-purple-400" />
                  Edit Your Review
                </Button>
              )}
            </div>
          )}

          {/* 3. Authenticated user with order in progress */}
          {isAuthenticated && eligibility?.reason === 'ORDER_IN_PROGRESS' && (
            <div className="p-6 bg-amber-50 dark:bg-amber-950/40 rounded-2xl border-2 border-amber-300 dark:border-amber-800/70 flex items-start gap-3.5 shadow-sm">
              <Package className="w-5 h-5 text-amber-700 dark:text-amber-400 shrink-0 mt-0.5" />
              <div>
                <h4 className="text-base font-extrabold text-amber-950 dark:text-amber-200">
                  Order In Progress
                </h4>
                <p className="text-xs font-semibold text-amber-900 dark:text-amber-300 mt-1">
                  Your purchase of this item is currently being processed or in delivery. You will be able to leave a verified review as soon as your order has been completed or delivered.
                </p>
              </div>
            </div>
          )}

          {/* 4. Authenticated user who has not purchased */}
          {isAuthenticated && eligibility?.reason === 'NOT_PURCHASED' && (
            <div className="p-6 bg-white dark:bg-slate-900 rounded-2xl border border-slate-300 dark:border-slate-800 flex items-start gap-3.5 shadow-sm">
              <ShieldCheck className="w-6 h-6 text-purple-700 dark:text-purple-400 shrink-0 mt-0.5" />
              <div>
                <h4 className="text-base font-extrabold text-slate-900 dark:text-slate-100">
                  Verified Purchase Required
                </h4>
                <p className="text-xs font-semibold text-slate-700 dark:text-slate-300 mt-1 leading-relaxed">
                  To ensure honest and authentic customer ratings, reviews can only be submitted by accounts that have completed a purchase of this product.
                </p>
              </div>
            </div>
          )}
        </>
      )}

      {/* Reviews List Component */}
      <ProductReviewsList
        productId={productId}
        currentUserId={currentUser?.id}
        isAuthenticated={isAuthenticated}
        selectedRating={selectedRating}
        onSelectRating={setSelectedRating}
        onEditReview={handleEditClick}
      />
    </section>
  );
};
