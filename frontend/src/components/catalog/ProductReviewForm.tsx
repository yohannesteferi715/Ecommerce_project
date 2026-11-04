import React, { useState } from 'react';
import { Star } from 'lucide-react';
import {
  useCreateProductReviewMutation,
  useUpdateProductReviewMutation,
} from '@/services/catalogApi';
import { Button } from '@/components/ui/Button';
import { Alert } from '@/components/ui/Alert';

interface ProductReviewFormProps {
  productId: number;
  initialReview?: {
    id?: number;
    rating: number;
    title?: string;
    comment: string;
  } | null;
  isEditing?: boolean;
  onSuccess: () => void;
  onCancel?: () => void;
}

const RATING_LABELS: Record<number, string> = {
  1: 'Very Poor',
  2: 'Poor',
  3: 'Average',
  4: 'Good',
  5: 'Excellent',
};

export const ProductReviewForm: React.FC<ProductReviewFormProps> = ({
  productId,
  initialReview = null,
  isEditing = false,
  onSuccess,
  onCancel,
}) => {
  const [createReview, { isLoading: isCreating }] = useCreateProductReviewMutation();
  const [updateReview, { isLoading: isUpdating }] = useUpdateProductReviewMutation();

  const [rating, setRating] = useState<number>(initialReview?.rating || 5);
  const [hoveredRating, setHoveredRating] = useState<number | null>(null);
  const [title, setTitle] = useState<string>(initialReview?.title || '');
  const [comment, setComment] = useState<string>(initialReview?.comment || '');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const isSubmitting = isCreating || isUpdating;
  const currentRating = hoveredRating || rating;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    const trimmedTitle = title.trim();
    const trimmedComment = comment.trim();

    // Frontend validation matching backend rules
    if (!rating || rating < 1 || rating > 5) {
      setErrorMessage('Please select a star rating between 1 and 5.');
      return;
    }

    if (trimmedTitle.length < 5) {
      setErrorMessage('Review title must be at least 5 characters long.');
      return;
    }

    if (trimmedTitle.length > 120) {
      setErrorMessage('Review title cannot exceed 120 characters.');
      return;
    }

    if (trimmedComment.length < 20) {
      setErrorMessage('Review description must be at least 20 characters long.');
      return;
    }

    if (trimmedComment.length > 3000) {
      setErrorMessage('Review description cannot exceed 3,000 characters.');
      return;
    }

    try {
      if (isEditing && initialReview?.id) {
        await updateReview({
          reviewId: initialReview.id,
          rating,
          title: trimmedTitle,
          comment: trimmedComment,
        }).unwrap();
      } else {
        await createReview({
          productId,
          rating,
          title: trimmedTitle,
          comment: trimmedComment,
        }).unwrap();
      }

      onSuccess();
    } catch (err: any) {
      const errorData = err?.data;
      if (typeof errorData === 'object' && errorData !== null) {
        if (typeof errorData.detail === 'string') {
          setErrorMessage(errorData.detail);
        } else if (Array.isArray(errorData.non_field_errors)) {
          setErrorMessage(errorData.non_field_errors.join(' '));
        } else if (errorData.title) {
          setErrorMessage(Array.isArray(errorData.title) ? errorData.title[0] : String(errorData.title));
        } else if (errorData.comment) {
          setErrorMessage(Array.isArray(errorData.comment) ? errorData.comment[0] : String(errorData.comment));
        } else if (errorData.rating) {
          setErrorMessage(Array.isArray(errorData.rating) ? errorData.rating[0] : String(errorData.rating));
        } else {
          setErrorMessage('Unable to submit your review. Please verify your input and try again.');
        }
      } else {
        setErrorMessage('A network error occurred while submitting. Please try again.');
      }
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-5 bg-white dark:bg-neutral-900 p-6 rounded-2xl border border-gray-200 dark:border-neutral-800 shadow-xs">
      <div className="flex items-center justify-between border-b border-gray-100 dark:border-neutral-800 pb-3">
        <h4 className="font-bold text-base text-gray-900 dark:text-white">
          {isEditing ? 'Edit Your Review' : 'Write a Customer Review'}
        </h4>
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            className="text-xs font-medium text-gray-500 hover:text-gray-700 dark:hover:text-neutral-300"
          >
            Cancel
          </button>
        )}
      </div>

      {errorMessage && (
        <Alert type="error" title="Submission Error">
          {errorMessage}
        </Alert>
      )}

      {/* Star Rating Picker */}
      <div>
        <label className="block text-xs font-semibold text-gray-700 dark:text-neutral-300 uppercase tracking-wider mb-2">
          Overall Rating <span className="text-red-500">*</span>
        </label>
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1">
            {[1, 2, 3, 4, 5].map((star) => (
              <button
                key={star}
                type="button"
                onMouseEnter={() => setHoveredRating(star)}
                onMouseLeave={() => setHoveredRating(null)}
                onClick={() => setRating(star)}
                className="p-1 rounded-sm focus:outline-none focus:ring-2 focus:ring-brand-500 transition-transform hover:scale-110"
                aria-label={`Rate ${star} star${star > 1 ? 's' : ''}: ${RATING_LABELS[star]}`}
              >
                <Star
                  className={`w-7 h-7 transition-colors ${
                    star <= currentRating
                      ? 'fill-current text-amber-400'
                      : 'text-gray-200 dark:text-neutral-700 hover:text-amber-200'
                  }`}
                />
              </button>
            ))}
          </div>

          <span className="text-sm font-semibold text-amber-600 dark:text-amber-400">
            {RATING_LABELS[currentRating] || ''}
          </span>
        </div>
      </div>

      {/* Review Headline/Title */}
      <div>
        <div className="flex items-center justify-between mb-1.5">
          <label htmlFor="review-title" className="block text-xs font-semibold text-gray-700 dark:text-neutral-300 uppercase tracking-wider">
            Review Title <span className="text-red-500">*</span>
          </label>
          <span className={`text-xs ${title.length > 120 ? 'text-red-500 font-bold' : 'text-gray-400 dark:text-neutral-500'}`}>
            {title.length} / 120
          </span>
        </div>
        <input
          id="review-title"
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          maxLength={120}
          required
          placeholder="e.g. Excellent build quality, exceeded my expectations!"
          className="w-full text-sm px-3.5 py-2.5 bg-gray-50 dark:bg-neutral-800 border border-gray-200 dark:border-neutral-700 rounded-xl text-gray-900 dark:text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-brand-500 focus:bg-white dark:focus:bg-neutral-900 transition-colors"
        />
        <p className="text-xs text-gray-500 dark:text-neutral-400 mt-1">
          Minimum 5 characters. Keep it clear and concise.
        </p>
      </div>

      {/* Review Description */}
      <div>
        <div className="flex items-center justify-between mb-1.5">
          <label htmlFor="review-comment" className="block text-xs font-semibold text-gray-700 dark:text-neutral-300 uppercase tracking-wider">
            Review Details <span className="text-red-500">*</span>
          </label>
          <span className={`text-xs ${comment.length > 3000 ? 'text-red-500 font-bold' : 'text-gray-400 dark:text-neutral-500'}`}>
            {comment.length} / 3,000
          </span>
        </div>
        <textarea
          id="review-comment"
          rows={4}
          value={comment}
          onChange={(e) => setComment(e.target.value)}
          maxLength={3000}
          required
          placeholder="What did you like or dislike? How does it fit your use case? Would you recommend it?"
          className="w-full text-sm p-3.5 bg-gray-50 dark:bg-neutral-800 border border-gray-200 dark:border-neutral-700 rounded-xl text-gray-900 dark:text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-brand-500 focus:bg-white dark:focus:bg-neutral-900 transition-colors"
        />
        <p className="text-xs text-gray-500 dark:text-neutral-400 mt-1">
          Minimum 20 characters. Honest, detailed reviews help the community most.
        </p>
      </div>

      <div className="flex items-center justify-end gap-3 pt-2">
        {onCancel && (
          <Button
            type="button"
            variant="outline"
            size="md"
            disabled={isSubmitting}
            onClick={onCancel}
          >
            Cancel
          </Button>
        )}

        <Button
          type="submit"
          variant="primary"
          size="md"
          isLoading={isSubmitting}
        >
          {isEditing ? 'Save Changes' : 'Submit Review'}
        </Button>
      </div>
    </form>
  );
};
