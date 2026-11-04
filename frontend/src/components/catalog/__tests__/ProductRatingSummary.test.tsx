import { screen, fireEvent } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import { ProductRatingSummary } from '../ProductRatingSummary';
import { renderWithProviders } from '@/test/utils';
import type { RatingSummaryResponse } from '@/types/catalog';

describe('ProductRatingSummary', () => {
  const mockSummary: RatingSummaryResponse = {
    average_rating: 4.5,
    total_reviews: 10,
    rating_distribution: {
      5: 6,
      4: 3,
      3: 1,
      2: 0,
      1: 0,
    },
    rating_percentages: {
      5: 60,
      4: 30,
      3: 10,
      2: 0,
      1: 0,
    },
  };

  it('renders average rating and total review count correctly', () => {
    renderWithProviders(<ProductRatingSummary summary={mockSummary} />);

    expect(screen.getByText('4.5')).toBeInTheDocument();
    expect(screen.getByText('10')).toBeInTheDocument();
    expect(screen.getByText(/verified reviews/i)).toBeInTheDocument();
  });

  it('renders rating distribution bars and percentages', () => {
    renderWithProviders(<ProductRatingSummary summary={mockSummary} />);

    expect(screen.getByText('60%')).toBeInTheDocument();
    expect(screen.getByText('(6)')).toBeInTheDocument();
    expect(screen.getByText('30%')).toBeInTheDocument();
    expect(screen.getByText('(3)')).toBeInTheDocument();
    expect(screen.getByText('10%')).toBeInTheDocument();
    expect(screen.getByText('(1)')).toBeInTheDocument();
  });

  it('triggers onSelectRating when clicking a star rating bar', () => {
    const handleSelectRating = vi.fn();
    renderWithProviders(
      <ProductRatingSummary
        summary={mockSummary}
        selectedRating={null}
        onSelectRating={handleSelectRating}
      />
    );

    const fiveStarBar = screen.getByRole('button', {
      name: /Filter by 5 stars, 6 reviews \(60%\)/i,
    });
    fireEvent.click(fiveStarBar);

    expect(handleSelectRating).toHaveBeenCalledWith(5);
  });

  it('allows clearing the filter when a rating is currently active', () => {
    const handleSelectRating = vi.fn();
    renderWithProviders(
      <ProductRatingSummary
        summary={mockSummary}
        selectedRating={5}
        onSelectRating={handleSelectRating}
      />
    );

    const clearButton = screen.getByText(/Showing 5-star only/i);
    expect(clearButton).toBeInTheDocument();

    fireEvent.click(clearButton);
    expect(handleSelectRating).toHaveBeenCalledWith(null);
  });

  it('handles empty / zero reviews gracefully', () => {
    renderWithProviders(
      <ProductRatingSummary
        summary={{
          average_rating: 0,
          total_reviews: 0,
          rating_distribution: { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 },
          rating_percentages: { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 },
        }}
      />
    );

    expect(screen.getByText('0.0')).toBeInTheDocument();
    expect(screen.getByText('No customer ratings yet')).toBeInTheDocument();
  });
});
