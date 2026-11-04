import { screen } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import { ProductReviewsSection } from '../ProductReviewsSection';
import { renderWithProviders } from '@/test/utils';
import * as catalogApi from '@/services/catalogApi';

vi.mock('@/services/catalogApi', async () => {
  const actual = await vi.importActual('@/services/catalogApi');
  return {
    ...actual,
    useGetProductRatingSummaryQuery: vi.fn().mockReturnValue({
      data: {
        average_rating: 4.5,
        total_reviews: 10,
        rating_distribution: { 5: 6, 4: 3, 3: 1, 2: 0, 1: 0 },
        rating_percentages: { 5: 60, 4: 30, 3: 10, 2: 0, 1: 0 },
      },
      isLoading: false,
    }),
    useGetProductReviewEligibilityQuery: vi.fn().mockReturnValue({
      data: {
        can_review: true,
        reason: null,
        message: 'Eligible to review',
        existing_review_id: null,
        existing_review: null,
      },
      isLoading: false,
    }),
    useGetProductReviewsQuery: vi.fn().mockReturnValue({
      data: { count: 0, next: null, previous: null, results: [] },
      isLoading: false,
      isFetching: false,
    }),
    useCreateProductReviewMutation: vi.fn().mockReturnValue([vi.fn(), { isLoading: false }]),
    useUpdateProductReviewMutation: vi.fn().mockReturnValue([vi.fn(), { isLoading: false }]),
    useDeleteProductReviewMutation: vi.fn().mockReturnValue([vi.fn(), { isLoading: false }]),
  };
});

describe('ProductReviewsSection', () => {
  it('renders section title, subtitle, and prompt for unauthenticated visitors', () => {
    renderWithProviders(
      <ProductReviewsSection
        productId={1}
        averageRating={4.2}
        totalReviews={8}
      />
    );

    expect(
      screen.getByRole('heading', { name: /Customer Reviews & Ratings/i })
    ).toBeInTheDocument();
    expect(
      screen.getByText(/Have you purchased this product\?/i)
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: /Sign In to Review/i })
    ).toBeInTheDocument();
  });

  it('renders "Write a Review" button when user is authenticated and eligible', () => {
    vi.mocked(catalogApi.useGetProductReviewEligibilityQuery).mockReturnValue({
      data: {
        can_review: true,
        reason: null,
        message: 'Eligible to review',
        existing_review_id: null,
        existing_review: null,
      },
      isLoading: false,
    } as any);

    renderWithProviders(
      <ProductReviewsSection
        productId={1}
        averageRating={4.5}
        totalReviews={12}
      />,
      {
        preloadedState: {
          auth: {
            isAuthenticated: true,
            user: { id: 5, email: 'reviewer@example.com', full_name: 'Jane Doe' },
          },
        },
      }
    );

    expect(
      screen.getByRole('heading', { name: /Customer Reviews & Ratings/i })
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: /Write a Review/i })
    ).toBeInTheDocument();
  });

  it('displays "You have reviewed this product" banner when reason is ALREADY_REVIEWED', () => {
    vi.mocked(catalogApi.useGetProductReviewEligibilityQuery).mockReturnValue({
      data: {
        can_review: false,
        reason: 'ALREADY_REVIEWED',
        message: 'You have already submitted a review for this product.',
        existing_review_id: 101,
        existing_review: {
          id: 101,
          rating: 5,
          title: 'Love it',
          comment: 'Outstanding quality, exceeded my highest expectations.',
          status: 'APPROVED',
          created_at: '2026-10-10T12:00:00Z',
        },
      },
      isLoading: false,
    } as any);

    renderWithProviders(
      <ProductReviewsSection
        productId={1}
        averageRating={4.5}
        totalReviews={12}
      />,
      {
        preloadedState: {
          auth: {
            isAuthenticated: true,
            user: { id: 5, email: 'reviewer@example.com', full_name: 'Jane Doe' },
          },
        },
      }
    );

    expect(
      screen.getByText('You have reviewed this product')
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: /Edit Your Review/i })
    ).toBeInTheDocument();
  });

  it('displays "Verified Purchase Required" banner when reason is NOT_PURCHASED', () => {
    vi.mocked(catalogApi.useGetProductReviewEligibilityQuery).mockReturnValue({
      data: {
        can_review: false,
        reason: 'NOT_PURCHASED',
        message: 'Only customers who have purchased this product may submit a review.',
        existing_review_id: null,
        existing_review: null,
      },
      isLoading: false,
    } as any);

    renderWithProviders(
      <ProductReviewsSection
        productId={1}
        averageRating={4.5}
        totalReviews={12}
      />,
      {
        preloadedState: {
          auth: {
            isAuthenticated: true,
            user: { id: 5, email: 'reviewer@example.com', full_name: 'Jane Doe' },
          },
        },
      }
    );

    expect(
      screen.getByText('Verified Purchase Required')
    ).toBeInTheDocument();
  });
});
