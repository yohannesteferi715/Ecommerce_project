import { screen, fireEvent } from '@testing-library/react';
import { describe, it, expect } from 'vitest';
import { ReviewHelpfulActions } from '../ReviewHelpfulActions';
import { renderWithProviders } from '@/test/utils';

describe('ReviewHelpfulActions', () => {
  it('renders helpful and unhelpful vote counts', () => {
    renderWithProviders(
      <ReviewHelpfulActions
        reviewId={10}
        helpfulVotes={14}
        unhelpfulVotes={2}
        userVote={null}
        isOwnReview={false}
        isAuthenticated={true}
      />
    );

    expect(screen.getByText('(14)')).toBeInTheDocument();
    expect(screen.getByText('(2)')).toBeInTheDocument();
    expect(screen.getByText('Was this review helpful?')).toBeInTheDocument();
  });

  it('prompts user to sign in if not authenticated when clicking vote', () => {
    renderWithProviders(
      <ReviewHelpfulActions
        reviewId={10}
        helpfulVotes={5}
        unhelpfulVotes={1}
        userVote={null}
        isOwnReview={false}
        isAuthenticated={false}
      />
    );

    const helpfulBtn = screen.getByRole('button', { name: /Mark helpful/i });
    fireEvent.click(helpfulBtn);

    expect(screen.getByText('Please sign in to vote on reviews.')).toBeInTheDocument();
  });

  it('disables voting and displays warning if the review belongs to the user', () => {
    renderWithProviders(
      <ReviewHelpfulActions
        reviewId={10}
        helpfulVotes={3}
        unhelpfulVotes={0}
        userVote={null}
        isOwnReview={true}
        isAuthenticated={true}
      />
    );

    const helpfulBtn = screen.getByRole('button', { name: /Mark helpful/i });
    expect(helpfulBtn).toBeDisabled();
    expect(helpfulBtn).toHaveAttribute('title', 'You cannot vote on your own review');
  });

  it('highlights the active user vote', () => {
    renderWithProviders(
      <ReviewHelpfulActions
        reviewId={10}
        helpfulVotes={8}
        unhelpfulVotes={1}
        userVote="HELPFUL"
        isOwnReview={false}
        isAuthenticated={true}
      />
    );

    const helpfulBtn = screen.getByRole('button', { name: /Mark helpful/i });
    expect(helpfulBtn.className).toContain('text-emerald-700');
  });
});
