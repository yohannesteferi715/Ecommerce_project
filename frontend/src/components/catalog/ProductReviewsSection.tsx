import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Star, MessageSquare, CheckCircle2 } from 'lucide-react';
import type { ProductReview } from '@/types/catalog';
import { useCreateProductReviewMutation } from '@/services/catalogApi';
import { useAppSelector } from '@/store/hooks';
import { selectIsAuthenticated } from '@/store/slices/authSlice';
import { Button } from '@/components/ui/Button';
import { Alert } from '@/components/ui/Alert';

interface ProductReviewsSectionProps {
  productId: number;
  reviews?: ProductReview[];
  averageRating?: number | null;
  totalReviews?: number;
}

export const ProductReviewsSection: React.FC<ProductReviewsSectionProps> = ({
  productId,
  reviews = [],
  averageRating,
  totalReviews = 0,
}) => {
  const isAuthenticated = useAppSelector(selectIsAuthenticated);
  const [createReview, { isLoading: isSubmitting }] =
    useCreateProductReviewMutation();

  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [submittedNotice, setSubmittedNotice] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    try {
      await createReview({
        productId,
        rating,
        comment: comment.trim(),
      }).unwrap();

      setSubmittedNotice(true);
      setComment('');
    } catch (err: unknown) {
      if (typeof err === 'object' && err !== null && 'data' in err) {
        const errorData = (err as { data: Record<string, unknown> }).data;
        setErrorMessage(
          typeof errorData.detail === 'string'
            ? errorData.detail
            : 'Unable to submit review. Please try again.'
        );
      } else {
        setErrorMessage('A network error occurred. Please try again.');
      }
    }
  };

  return (
    <div className="space-y-6 pt-8 border-t border-gray-200">
      {/* Reviews Summary Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h3 className="text-xl font-bold text-gray-900">Customer Reviews</h3>
          <div className="flex items-center gap-2 mt-1">
            <div className="flex items-center text-amber-500">
              {Array.from({ length: 5 }).map((_, i) => (
                <Star
                  key={i}
                  className={`w-4 h-4 ${
                    i < Math.round(averageRating || 0)
                      ? 'fill-current'
                      : 'text-gray-300'
                  }`}
                />
              ))}
            </div>
            <span className="font-semibold text-sm text-gray-900">
              {averageRating ? averageRating.toFixed(1) : 'No reviews yet'}
            </span>
            <span className="text-sm text-gray-500">
              ({totalReviews} verified {totalReviews === 1 ? 'review' : 'reviews'})
            </span>
          </div>
        </div>
      </div>

      {/* Review Submission Form */}
      <div className="p-5 bg-gray-50 rounded-xl border border-gray-200">
        <h4 className="font-semibold text-sm text-gray-900 mb-3">
          Write a Review
        </h4>

        {!isAuthenticated ? (
          <p className="text-sm text-gray-600">
            Please{' '}
            <Link to="/login" className="text-brand-600 font-semibold underline">
              sign in
            </Link>{' '}
            to share your feedback on this product.
          </p>
        ) : submittedNotice ? (
          <div className="flex items-center gap-2 text-green-700 bg-green-50 p-3 rounded-lg border border-green-200 text-sm">
            <CheckCircle2 className="w-5 h-5 flex-shrink-0" />
            <span>
              Thank you! Your review has been submitted and will appear once approved by an admin.
            </span>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-3">
            {errorMessage && (
              <Alert type="error" title="Review Submission Failed">
                {errorMessage}
              </Alert>
            )}

            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1">
                Rating
              </label>
              <div className="flex items-center gap-1">
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    type="button"
                    onClick={() => setRating(star)}
                    className="p-1 text-amber-400 hover:text-amber-500 focus:outline-none"
                    aria-label={`${star} stars`}
                  >
                    <Star
                      className={`w-6 h-6 ${
                        star <= rating ? 'fill-current text-amber-500' : 'text-gray-300'
                      }`}
                    />
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label htmlFor="review-comment" className="block text-xs font-medium text-gray-700 mb-1">
                Your Review
              </label>
              <textarea
                id="review-comment"
                rows={3}
                required
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                placeholder="What did you like or dislike about this product?"
                className="w-full text-sm p-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-500"
              />
            </div>

            <Button
              type="submit"
              variant="primary"
              size="sm"
              isLoading={isSubmitting}
            >
              Submit Review
            </Button>
          </form>
        )}
      </div>

      {/* Reviews List */}
      <div className="space-y-4">
        {reviews.length === 0 ? (
          <div className="text-center py-8 text-gray-500 text-sm">
            <MessageSquare className="w-8 h-8 text-gray-300 mx-auto mb-2" />
            No customer reviews yet. Be the first to review this product!
          </div>
        ) : (
          reviews.map((rev) => (
            <div
              key={rev.id}
              className="p-4 bg-white rounded-xl border border-gray-100 shadow-sm space-y-2"
            >
              <div className="flex items-center justify-between">
                <span className="font-semibold text-sm text-gray-900">
                  {rev.user_name || 'Customer'}
                </span>
                <span className="text-xs text-gray-400">
                  {new Date(rev.created_at).toLocaleDateString()}
                </span>
              </div>
              <div className="flex items-center text-amber-500">
                {Array.from({ length: 5 }).map((_, i) => (
                  <Star
                    key={i}
                    className={`w-3.5 h-3.5 ${
                      i < rev.rating ? 'fill-current' : 'text-gray-200'
                    }`}
                  />
                ))}
              </div>
              <p className="text-sm text-gray-700">{rev.comment}</p>
            </div>
          ))
        )}
      </div>
    </div>
  );
};
