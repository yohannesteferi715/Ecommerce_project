import { render, screen } from '@testing-library/react';
import { describe, it, expect } from 'vitest';
import {
  OrderStatusBadge,
  PaymentStatusBadge,
  FulfillmentStatusBadge,
} from '../OrderStatusBadge';

describe('OrderStatusBadge', () => {
  it('renders pending status badge', () => {
    render(<OrderStatusBadge status="pending" />);
    expect(screen.getByText('Pending')).toBeInTheDocument();
  });

  it('renders confirmed status badge', () => {
    render(<OrderStatusBadge status="confirmed" />);
    expect(screen.getByText('Confirmed')).toBeInTheDocument();
  });

  it('renders completed status badge', () => {
    render(<OrderStatusBadge status="completed" />);
    expect(screen.getByText('Completed')).toBeInTheDocument();
  });

  it('renders cancelled status badge', () => {
    render(<OrderStatusBadge status="cancelled" />);
    expect(screen.getByText('Cancelled')).toBeInTheDocument();
  });
});

describe('PaymentStatusBadge', () => {
  it('renders paid payment badge', () => {
    render(<PaymentStatusBadge status="paid" />);
    expect(screen.getByText('Paid')).toBeInTheDocument();
  });

  it('renders unpaid/pending payment badge', () => {
    render(<PaymentStatusBadge status="unpaid" />);
    expect(screen.getByText('Payment Pending')).toBeInTheDocument();
  });
});

describe('FulfillmentStatusBadge', () => {
  it('renders delivered fulfillment badge', () => {
    render(<FulfillmentStatusBadge status="delivered" />);
    expect(screen.getByText('Delivered')).toBeInTheDocument();
  });

  it('renders shipped fulfillment badge', () => {
    render(<FulfillmentStatusBadge status="shipped" />);
    expect(screen.getByText('Shipped')).toBeInTheDocument();
  });
});
