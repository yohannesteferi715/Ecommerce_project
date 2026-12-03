import { describe, it, expect } from 'vitest';
import { screen, fireEvent } from '@testing-library/react';
import { renderWithProviders } from '@/test/utils';
import { OrderCard } from '../OrderCard';
import { SourceCitations } from '../SourceCitations';
import { SupportHandoffCard } from '../SupportHandoffCard';
import { ToolExecutionIndicator } from '../ToolExecutionIndicator';

describe('AI Assistant Reusable Components', () => {
  it('renders OrderCard with verified tracking link when available', () => {
    renderWithProviders(
      <OrderCard
        order={{
          order_id: 'ORD-1025',
          order_uuid: 'uuid-1025',
          order_date: '2026-11-20T10:00:00Z',
          order_status: 'processing',
          payment_status: 'paid',
          shipping_status: 'shipped',
          shipping_status_display: 'Shipped',
          total_amount: '1500.00',
          currency: 'ETB',
          tracking_number: 'ETH-9988',
          carrier_name: 'EthioPost',
          tracking_url: 'https://track.example.com/ETH-9988',
          estimated_delivery_date: '2026-12-05',
          item_count: 2,
        }}
      />
    );

    expect(screen.getByText('ORD-1025')).toBeInTheDocument();
    expect(screen.getByText('ETH-9988')).toBeInTheDocument();
    expect(screen.getByText('EthioPost')).toBeInTheDocument();
    const link = screen.getByRole('link', { name: /track shipment/i });
    expect(link).toHaveAttribute('href', 'https://track.example.com/ETH-9988');
  });

  it('hides unsafe/missing tracking link gracefully in OrderCard', () => {
    renderWithProviders(
      <OrderCard
        order={{
          order_id: 'ORD-1026',
          order_uuid: 'uuid-1026',
          status: 'pending',
          shipping_status: 'unfulfilled',
          tracking_number: null,
          tracking_url: 'javascript:alert(1)',
          shipping_message: 'Your order has not been shipped yet.',
        }}
      />
    );

    expect(screen.getByText('ORD-1026')).toBeInTheDocument();
    expect(screen.getByText(/has not been shipped yet/i)).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /track shipment/i })).not.toBeInTheDocument();
  });

  it('toggles SourceCitations details and displays doc metadata', () => {
    renderWithProviders(
      <SourceCitations
        sources={[
          {
            ref_id: 'S1',
            document_id: 'doc-123',
            title: 'Store Return Policy',
            section_identifier: 'Page 1 · chunk-1',
            chunk_id: 'chunk-1',
            category: 'returns',
            excerpt: 'Standard items may be returned within 14 days.',
          },
        ]}
      />
    );

    const toggle = screen.getByRole('button', { name: /sources \(1\)/i });
    fireEvent.click(toggle);

    expect(screen.getByText('Store Return Policy')).toBeInTheDocument();
    expect(screen.getByText('Page 1 · chunk-1')).toBeInTheDocument();
    expect(screen.getByText(/14 days/)).toBeInTheDocument();
  });

  it('renders ToolExecutionIndicator loading and completed tool labels', () => {
    const { rerender } = renderWithProviders(
      <ToolExecutionIndicator isLoading loadingLabel="Checking your orders..." />
    );
    expect(screen.getByText('Checking your orders...')).toBeInTheDocument();

    rerender(
      <ToolExecutionIndicator
        executions={[
          {
            tool_name: 'get_latest_orders',
            label: 'Checking your orders...',
            status: 'success',
          },
        ]}
      />
    );
    expect(screen.getByText('Checking your orders...')).toBeInTheDocument();
  });

  it('renders SupportHandoffCard phones and emails when handoff is required', () => {
    renderWithProviders(
      <SupportHandoffCard
        handoff={{
          required: true,
          reason: 'unsupported_request',
          contacts: {
            phones: ['+251 911 000 000'],
            emails: ['support@yoshop.et'],
          },
        }}
      />
    );

    expect(screen.getByText('+251 911 000 000')).toBeInTheDocument();
    expect(screen.getByText('support@yoshop.et')).toBeInTheDocument();
  });
});
