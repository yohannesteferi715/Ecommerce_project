import React, { useState } from 'react';
import { ThumbsUp, ThumbsDown } from 'lucide-react';
import {
  useVoteOnReviewMutation,
  useRemoveReviewVoteMutation,
} from '@/services/catalogApi';
import type { ReviewVoteType } from '@/types/catalog';

interface ReviewHelpfulActionsProps {
  reviewId: number;
  helpfulVotes?: number;
  unhelpfulVotes?: number;
  userVote?: ReviewVoteType | null;
  isOwnReview?: boolean;
  isAuthenticated?: boolean;
}

export const ReviewHelpfulActions: React.FC<ReviewHelpfulActionsProps> = ({
  reviewId,
  helpfulVotes = 0,
  unhelpfulVotes = 0,
  userVote = null,
  isOwnReview = false,
  isAuthenticated = false,
}) => {
  const [voteOnReview, { isLoading: isVoting }] = useVoteOnReviewMutation();
  const [removeReviewVote, { isLoading: isRemoving }] = useRemoveReviewVoteMutation();
  const [notice, setNotice] = useState<string | null>(null);

  const isBusy = isVoting || isRemoving;

  const handleVote = async (type: ReviewVoteType) => {
    setNotice(null);

    if (!isAuthenticated) {
      setNotice('Please sign in to vote on reviews.');
      return;
    }

    if (isOwnReview) {
      setNotice('You cannot vote on your own review.');
      return;
    }

    try {
      if (userVote === type) {
        // Un-vote
        await removeReviewVote(reviewId).unwrap();
      } else {
        // Cast or switch vote
        await voteOnReview({ reviewId, vote_type: type }).unwrap();
      }
    } catch (err: any) {
      const msg = err?.data?.detail || err?.data?.vote_type?.[0] || 'Unable to register vote.';
      setNotice(msg);
    }
  };

  return (
    <div className="flex flex-col items-start gap-1">
      <div className="flex items-center gap-2">
        <span className="text-xs text-gray-500 dark:text-neutral-400 font-medium">Was this review helpful?</span>

        {/* Helpful (Thumbs Up) */}
        <button
          type="button"
          disabled={isBusy || isOwnReview}
          onClick={() => handleVote('HELPFUL')}
          title={isOwnReview ? 'You cannot vote on your own review' : 'Mark as helpful'}
          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium border transition-colors ${
            userVote === 'HELPFUL'
              ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 border-emerald-300 dark:border-emerald-800'
              : 'bg-white dark:bg-neutral-800 text-gray-600 dark:text-neutral-300 border-gray-200 dark:border-neutral-700 hover:bg-gray-50 dark:hover:bg-neutral-700'
          } ${isOwnReview ? 'opacity-50 cursor-not-allowed' : ''}`}
          aria-label={`Mark helpful, currently ${helpfulVotes} votes`}
        >
          <ThumbsUp className={`w-3.5 h-3.5 ${userVote === 'HELPFUL' ? 'fill-current' : ''}`} />
          <span>Helpful</span>
          {helpfulVotes > 0 && <span className="font-semibold">({helpfulVotes})</span>}
        </button>

        {/* Not Helpful (Thumbs Down) */}
        <button
          type="button"
          disabled={isBusy || isOwnReview}
          onClick={() => handleVote('NOT_HELPFUL')}
          title={isOwnReview ? 'You cannot vote on your own review' : 'Mark as not helpful'}
          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium border transition-colors ${
            userVote === 'NOT_HELPFUL'
              ? 'bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-400 border-rose-300 dark:border-rose-800'
              : 'bg-white dark:bg-neutral-800 text-gray-600 dark:text-neutral-300 border-gray-200 dark:border-neutral-700 hover:bg-gray-50 dark:hover:bg-neutral-700'
          } ${isOwnReview ? 'opacity-50 cursor-not-allowed' : ''}`}
          aria-label={`Mark unhelpful, currently ${unhelpfulVotes} votes`}
        >
          <ThumbsDown className={`w-3.5 h-3.5 ${userVote === 'NOT_HELPFUL' ? 'fill-current' : ''}`} />
          {unhelpfulVotes > 0 && <span className="font-semibold">({unhelpfulVotes})</span>}
        </button>
      </div>

      {notice && (
        <span className="text-xs text-amber-600 dark:text-amber-400 font-medium">
          {notice}
        </span>
      )}
    </div>
  );
};
