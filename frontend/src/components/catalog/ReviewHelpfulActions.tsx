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
    <div className="flex flex-col items-start gap-1.5">
      <div className="flex items-center gap-2.5 flex-wrap">
        <span className="text-xs text-slate-800 dark:text-slate-200 font-bold">
          Was this review helpful?
        </span>

        {/* Helpful (Thumbs Up) */}
        <button
          type="button"
          disabled={isBusy || isOwnReview}
          onClick={() => handleVote('HELPFUL')}
          title={isOwnReview ? 'You cannot vote on your own review' : 'Mark as helpful'}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
            userVote === 'HELPFUL'
              ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border-2 border-emerald-500 shadow-xs'
              : 'bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200 border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700 hover:border-slate-400 dark:hover:border-slate-600 shadow-2xs'
          } ${isOwnReview ? 'opacity-50 cursor-not-allowed' : ''}`}
          aria-label={`Mark helpful, currently ${helpfulVotes} votes`}
        >
          <ThumbsUp className={`w-3.5 h-3.5 ${userVote === 'HELPFUL' ? 'fill-current text-emerald-700 dark:text-emerald-400' : 'text-slate-600 dark:text-slate-400'}`} />
          <span>Helpful</span>
          {helpfulVotes > 0 && <span className="font-extrabold text-slate-900 dark:text-slate-100">({helpfulVotes})</span>}
        </button>

        {/* Not Helpful (Thumbs Down) */}
        <button
          type="button"
          disabled={isBusy || isOwnReview}
          onClick={() => handleVote('NOT_HELPFUL')}
          title={isOwnReview ? 'You cannot vote on your own review' : 'Mark as not helpful'}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
            userVote === 'NOT_HELPFUL'
              ? 'bg-rose-50 dark:bg-rose-950/60 text-rose-800 dark:text-rose-300 border-2 border-rose-500 shadow-xs'
              : 'bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200 border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700 hover:border-slate-400 dark:hover:border-slate-600 shadow-2xs'
          } ${isOwnReview ? 'opacity-50 cursor-not-allowed' : ''}`}
          aria-label={`Mark unhelpful, currently ${unhelpfulVotes} votes`}
        >
          <ThumbsDown className={`w-3.5 h-3.5 ${userVote === 'NOT_HELPFUL' ? 'fill-current text-rose-700 dark:text-rose-400' : 'text-slate-600 dark:text-slate-400'}`} />
          <span>Not Helpful</span>
          {unhelpfulVotes > 0 && <span className="font-extrabold text-slate-900 dark:text-slate-100">({unhelpfulVotes})</span>}
        </button>
      </div>

      {notice && (
        <span className="text-xs font-bold text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/60 px-2.5 py-1 rounded-md border border-amber-300 dark:border-amber-800">
          {notice}
        </span>
      )}
    </div>
  );
};
