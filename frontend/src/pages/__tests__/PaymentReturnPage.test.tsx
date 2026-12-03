import { screen, waitFor } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { PaymentReturnPage } from '../PaymentReturnPage';
import { renderWithProviders } from '@/test/utils';
import * as paymentsApiModule from '@/services/paymentsApi';

describe('PaymentReturnPage', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('renders reference not found state if query param is missing', () => {
    renderWithProviders(<PaymentReturnPage />);

    expect(screen.getByText('Reference Not Found')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /view my orders/i })).toBeInTheDocument();
  });

  it('renders verified success payment state when status is success', async () => {
    vi.spyOn(paymentsApiModule, 'useGetPaymentByReferenceQuery').mockReturnValue({
      data: {
        success: true,
        data: {
          id: 'pay-uuid-123',
          order: 'ord-uuid-456',
          order_number: 'ORD-2026-999',
          merchant_reference: 'YP261102REFTEST',
          chapa_reference: 'CHAPA_REF_123',
          amount: '150.00',
          amount_in_cents: 15000,
          currency: 'ETB',
          status: 'success',
          checkout_url: 'https://checkout.chapa.co/test',
          paid_at: '2026-11-02T22:00:00Z',
          payment_method: 'telebirr',
          created_at: '2026-11-02T21:55:00Z',
          updated_at: '2026-11-02T22:00:00Z',
        },
      },
      isLoading: false,
      isFetching: false,
      isError: false,
      refetch: vi.fn(),
    } as unknown as ReturnType<typeof paymentsApiModule.useGetPaymentByReferenceQuery>);

    renderWithProviders(<PaymentReturnPage />, {
      routerInitialEntries: ['/payment/return?merchant_reference=YP261102REFTEST'],
    });

    await waitFor(() => {
      expect(screen.getByText(/Payment Verified & Completed/i)).toBeInTheDocument();
      expect(screen.getByText('Thank you for your payment!')).toBeInTheDocument();
      expect(screen.getByText('ORD-2026-999')).toBeInTheDocument();
      expect(screen.getByText('YP261102REFTEST')).toBeInTheDocument();
      expect(screen.getByText('ETB 150.00')).toBeInTheDocument();
      expect(screen.getByText('telebirr')).toBeInTheDocument();
    });
  });

  it('renders pending status with auto-refresh indicator when payment is pending', async () => {
    vi.spyOn(paymentsApiModule, 'useGetPaymentByReferenceQuery').mockReturnValue({
      data: {
        success: true,
        data: {
          id: 'pay-uuid-pending',
          order: 'ord-uuid-789',
          order_number: 'ORD-2026-888',
          merchant_reference: 'YP261102PENDING',
          chapa_reference: null,
          amount: '200.00',
          amount_in_cents: 20000,
          currency: 'ETB',
          status: 'pending',
          checkout_url: 'https://checkout.chapa.co/pending',
          paid_at: null,
          payment_method: null,
          created_at: '2026-11-02T22:00:00Z',
          updated_at: '2026-11-02T22:00:00Z',
        },
      },
      isLoading: false,
      isFetching: false,
      isError: false,
      refetch: vi.fn(),
    } as unknown as ReturnType<typeof paymentsApiModule.useGetPaymentByReferenceQuery>);

    renderWithProviders(<PaymentReturnPage />, {
      routerInitialEntries: ['/payment/return?merchant_reference=YP261102PENDING'],
    });

    await waitFor(() => {
      expect(screen.getByText(/Payment Processing/i)).toBeInTheDocument();
      expect(screen.getByText('Awaiting Gateway Confirmation')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /check status now/i })).toBeInTheDocument();
    });
  });

  it('renders failed state with retry button when payment failed', async () => {
    vi.spyOn(paymentsApiModule, 'useGetPaymentByReferenceQuery').mockReturnValue({
      data: {
        success: true,
        data: {
          id: 'pay-uuid-failed',
          order: 'ord-uuid-failed',
          order_number: 'ORD-2026-777',
          merchant_reference: 'YP261102FAILED',
          chapa_reference: null,
          amount: '90.00',
          amount_in_cents: 9000,
          currency: 'ETB',
          status: 'failed',
          checkout_url: null,
          paid_at: null,
          payment_method: null,
          created_at: '2026-11-02T22:00:00Z',
          updated_at: '2026-11-02T22:00:00Z',
        },
      },
      isLoading: false,
      isFetching: false,
      isError: false,
      refetch: vi.fn(),
    } as unknown as ReturnType<typeof paymentsApiModule.useGetPaymentByReferenceQuery>);

    renderWithProviders(<PaymentReturnPage />, {
      routerInitialEntries: ['/payment/return?merchant_reference=YP261102FAILED'],
    });

    await waitFor(() => {
      expect(screen.getByText(/Payment Failed/i)).toBeInTheDocument();
      expect(screen.getByText('Payment could not be processed')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /retry payment with chapa/i })).toBeInTheDocument();
    });
  });

  it('handles backend uppercase SUCCESS status and order_payment_status paid', async () => {
    vi.spyOn(paymentsApiModule, 'useGetPaymentByReferenceQuery').mockReturnValue({
      data: {
        success: true,
        data: {
          id: 'pay-uuid-uppercase',
          order: 'ord-uuid-uppercase',
          order_id: 'ord-uuid-uppercase',
          order_number: 'ORD-2026-UPPER',
          order_status: 'confirmed',
          order_payment_status: 'paid',
          merchant_reference: 'YP261102UPPER',
          chapa_reference: 'CHAPA_UPPER_123',
          amount: '62500.00',
          currency: 'ETB',
          status: 'SUCCESS',
          checkout_url: null,
          paid_at: '2026-11-02T22:30:00Z',
          payment_method: 'telebirr',
          created_at: '2026-11-02T22:00:00Z',
          updated_at: '2026-11-02T22:30:00Z',
        },
      },
      isLoading: false,
      isFetching: false,
      isError: false,
      refetch: vi.fn(),
    } as unknown as ReturnType<typeof paymentsApiModule.useGetPaymentByReferenceQuery>);

    renderWithProviders(<PaymentReturnPage />, {
      routerInitialEntries: ['/payment/return?merchant_reference=YP261102UPPER'],
    });

    await waitFor(() => {
      expect(screen.getByText(/Payment Verified & Completed/i)).toBeInTheDocument();
      expect(screen.getByText('ORD-2026-UPPER')).toBeInTheDocument();
      expect(screen.getByText('ETB 62,500.00')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /view order details/i })).toBeInTheDocument();
    });
  });
});
