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
    <section className="space-y-8 pt-10 border-t border-gray-200 dark:border-neutral-800" aria-labelledby="reviews-heading">
      {/* Section Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h3 id="reviews-heading" className="text-2xl font-bold tracking-tight text-gray-900 dark:text-white">
            Customer Reviews & Ratings
          </h3>
          <p className="text-sm text-gray-500 dark:text-neutral-400 mt-1">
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
            className="flex items-center gap-2 self-start sm:self-auto shadow-sm"
          >
            <Plus className="w-4 h-4" />
            Write a Review
          </Button>
        )}
      </div>

      {/* Submitted Notice Banner */}
      {showSubmittedSuccess && (
        <div className="flex items-start gap-3 p-4 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 rounded-2xl text-emerald-800 dark:text-emerald-300 text-sm animate-fadeIn">
          <CheckCircle2 className="w-5 h-5 flex-shrink-0 text-emerald-600 dark:text-emerald-400 mt-0.5" />
          <div className="space-y-0.5">
            <h5 className="font-semibold">Review Submitted Successfully!</h5>
            <p className="text-xs text-emerald-700 dark:text-emerald-400">
              Thank you for sharing your experience. Your review has been received and will appear publicly once verified by moderation.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowSubmittedSuccess(false)}
            className="ml-auto text-emerald-600 hover:text-emerald-800 dark:text-emerald-400"
            aria-label="Dismiss notice"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Rating Breakdown & Distribution Summary */}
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
            <div className="p-5 bg-gray-50 dark:bg-neutral-900/60 rounded-2xl border border-gray-200 dark:border-neutral-800 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <h4 className="text-sm font-semibold text-gray-900 dark:text-white">
                  Have you purchased this product?
                </h4>
                <p className="text-xs text-gray-500 dark:text-neutral-400">
                  Please sign in to verify your purchase and submit your review.
                </p>
              </div>
              <Link to="/login">
                <Button variant="outline" size="sm" className="whitespace-nowrap">
                  Sign In to Review
                </Button>
              </Link>
            </div>
          )}

          {/* 2. Authenticated user who already reviewed */}
          {isAuthenticated && eligibility?.reason === 'ALREADY_REVIEWED' && (
            <div className="p-5 bg-brand-50/60 dark:bg-brand-950/20 rounded-2xl border border-brand-200 dark:border-brand-900 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <div className="flex items-start gap-3">
                <CheckCircle2 className="w-5 h-5 text-brand-600 dark:text-brand-400 shrink-0 mt-0.5" />
                <div>
                  <h4 className="text-sm font-bold text-gray-900 dark:text-white flex items-center gap-2">
                    You have reviewed this product
                    {eligibility.existing_review?.status && eligibility.existing_review.status !== 'APPROVED' && (
                      <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-300">
                        {eligibility.existing_review.status === 'PENDING'
                          ? 'Pending Approval'
                          : eligibility.existing_review.status}
                      </span>
                    )}
                  </h4>
                  <p className="text-xs text-gray-600 dark:text-neutral-300 mt-0.5">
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
                  className="flex items-center gap-1.5 shrink-0"
                >
                  <Pencil className="w-3.5 h-3.5" />
                  Edit Your Review
                </Button>
              )}
            </div>
          )}

          {/* 3. Authenticated user with order in progress */}
          {isAuthenticated && eligibility?.reason === 'ORDER_IN_PROGRESS' && (
            <div className="p-4 bg-amber-50 dark:bg-amber-950/20 rounded-2xl border border-amber-200 dark:border-amber-900 flex items-start gap-3">
              <Package className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
              <div>
                <h4 className="text-sm font-semibold text-amber-900 dark:text-amber-200">
                  Order In Progress
                </h4>
                <p className="text-xs text-amber-700 dark:text-amber-400 mt-0.5">
                  Your purchase of this item is currently being processed or in delivery. You will be able to leave a verified review as soon as your order has been completed or delivered.
                </p>
              </div>
            </div>
          )}

          {/* 4. Authenticated user who has not purchased */}
          {isAuthenticated && eligibility?.reason === 'NOT_PURCHASED' && (
            <div className="p-4 bg-gray-50 dark:bg-neutral-900/60 rounded-2xl border border-gray-200 dark:border-neutral-800 flex items-start gap-3">
              <ShieldCheck className="w-5 h-5 text-gray-500 dark:text-neutral-400 shrink-0 mt-0.5" />
              <div>
                <h4 className="text-sm font-semibold text-gray-800 dark:text-neutral-200">
                  Verified Purchase Required
                </h4>
                <p className="text-xs text-gray-500 dark:text-neutral-400 mt-0.5">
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
