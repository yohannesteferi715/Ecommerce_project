import { screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import { ProductReviewForm } from '../ProductReviewForm';
import { renderWithProviders } from '@/test/utils';

describe('ProductReviewForm', () => {
  it('renders rating picker, title input, and description textarea', () => {
    renderWithProviders(
      <ProductReviewForm
        productId={1}
        onSuccess={vi.fn()}
      />
    );

    expect(screen.getByText('Write a Customer Review')).toBeInTheDocument();
    expect(screen.getByText(/Overall Rating/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Review Title/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Review Details/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Submit Review/i })).toBeInTheDocument();
  });

  it('updates rating label when clicking stars', () => {
    renderWithProviders(
      <ProductReviewForm
        productId={1}
        onSuccess={vi.fn()}
      />
    );

    // Initial default is 5 stars (Excellent)
    expect(screen.getByText('Excellent')).toBeInTheDocument();

    // Click 4 stars
    const fourStarBtn = screen.getByRole('button', { name: /Rate 4 stars: Good/i });
    fireEvent.click(fourStarBtn);

    expect(screen.getByText('Good')).toBeInTheDocument();
  });

  it('validates minimum title length (5 chars) and description length (20 chars)', async () => {
    renderWithProviders(
      <ProductReviewForm
        productId={1}
        onSuccess={vi.fn()}
      />
    );

    const titleInput = screen.getByLabelText(/Review Title/i);
    const commentInput = screen.getByLabelText(/Review Details/i);
    const submitBtn = screen.getByRole('button', { name: /Submit Review/i });

    // Too short title
    fireEvent.change(titleInput, { target: { value: 'Hi' } });
    fireEvent.change(commentInput, { target: { value: 'This is a long enough review comment that exceeds twenty chars' } });
    fireEvent.click(submitBtn);

    await waitFor(() => {
      expect(screen.getByText('Review title must be at least 5 characters long.')).toBeInTheDocument();
    });

    // Valid title, too short description
    fireEvent.change(titleInput, { target: { value: 'Great Product' } });
    fireEvent.change(commentInput, { target: { value: 'Too short' } });
    fireEvent.click(submitBtn);

    await waitFor(() => {
      expect(screen.getByText('Review description must be at least 20 characters long.')).toBeInTheDocument();
    });
  });

  it('pre-populates values when editing an existing review', () => {
    const existingReview = {
      id: 42,
      rating: 4,
      title: 'Solid build quality',
      comment: 'Very pleased with this purchase, works as advertised in daily use.',
    };

    renderWithProviders(
      <ProductReviewForm
        productId={1}
        initialReview={existingReview}
        isEditing={true}
        onSuccess={vi.fn()}
      />
    );

    expect(screen.getByText('Edit Your Review')).toBeInTheDocument();
    expect(screen.getByDisplayValue('Solid build quality')).toBeInTheDocument();
    expect(screen.getByDisplayValue('Very pleased with this purchase, works as advertised in daily use.')).toBeInTheDocument();
    expect(screen.getByText('Good')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Save Changes/i })).toBeInTheDocument();
  });
});
