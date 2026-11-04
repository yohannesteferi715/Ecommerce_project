import { screen, fireEvent } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import { ProductReviewsList } from '../ProductReviewsList';
import { renderWithProviders } from '@/test/utils';
import * as catalogApi from '@/services/catalogApi';

const mockReviews = [
  {
    id: 101,
    product: 1,
    user: 5,
    user_name: 'John Doe',
    rating: 5,
    title: 'Superb quality and fit',
    comment: 'I really love this product, fabric is high quality and delivery was fast.',
    status: 'APPROVED' as const,
    is_approved: true,
    verified_purchase: true,
    helpful_votes: 12,
    unhelpful_votes: 1,
    user_vote: null,
    created_at: '2026-10-15T10:00:00Z',
    updated_at: '2026-10-15T10:00:00Z',
  },
  {
    id: 102,
    product: 1,
    user: 8,
    user_name: 'Sara Smith',
    rating: 4,
    title: 'Good value for money',
    comment: 'Satisfied overall with the purchase, matches description.',
    status: 'APPROVED' as const,
    is_approved: true,
    verified_purchase: false,
    helpful_votes: 3,
    unhelpful_votes: 0,
    user_vote: null,
    created_at: '2026-10-18T12:00:00Z',
    updated_at: '2026-10-18T12:00:00Z',
  },
];

vi.mock('@/services/catalogApi', async () => {
  const actual = await vi.importActual('@/services/catalogApi');
  return {
    ...actual,
    useGetProductReviewsQuery: vi.fn(),
    useDeleteProductReviewMutation: vi.fn().mockReturnValue([vi.fn(), { isLoading: false }]),
    useVoteOnReviewMutation: vi.fn().mockReturnValue([vi.fn(), { isLoading: false }]),
    useRemoveReviewVoteMutation: vi.fn().mockReturnValue([vi.fn(), { isLoading: false }]),
  };
});

describe('ProductReviewsList', () => {
  it('renders filter pills, sort dropdown, and list of reviews', () => {
    vi.mocked(catalogApi.useGetProductReviewsQuery).mockReturnValue({
      data: {
        count: 2,
        next: null,
        previous: null,
        results: mockReviews,
      },
      isLoading: false,
      isFetching: false,
    } as any);

    renderWithProviders(
      <ProductReviewsList
        productId={1}
        currentUserId={5}
        isAuthenticated={true}
        selectedRating={null}
        onSelectRating={vi.fn()}
      />
    );

    expect(screen.getByText('All')).toBeInTheDocument();
    expect(screen.getByText('5')).toBeInTheDocument();
    expect(screen.getByLabelText(/Sort:/i)).toBeInTheDocument();

    // Check review 1
    expect(screen.getByText('John Doe')).toBeInTheDocument();
    expect(screen.getByText('Superb quality and fit')).toBeInTheDocument();
    expect(screen.getByText(/Verified Purchase/i)).toBeInTheDocument();
    expect(screen.getByText('Your Review')).toBeInTheDocument();

    // Check review 2
    expect(screen.getByText('Sara Smith')).toBeInTheDocument();
    expect(screen.getByText('Good value for money')).toBeInTheDocument();
  });

  it('triggers onSelectRating when clicking a star filter pill', () => {
    vi.mocked(catalogApi.useGetProductReviewsQuery).mockReturnValue({
      data: { count: 0, next: null, previous: null, results: [] },
      isLoading: false,
      isFetching: false,
    } as any);

    const handleSelectRating = vi.fn();
    renderWithProviders(
      <ProductReviewsList
        productId={1}
        selectedRating={null}
        onSelectRating={handleSelectRating}
      />
    );

    const fiveStarPill = screen.getByRole('button', { name: '5' });
    fireEvent.click(fiveStarPill);

    expect(handleSelectRating).toHaveBeenCalledWith(5);
  });
});
