import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ForgotPasswordPage } from '../ForgotPasswordPage';
import { renderWithProviders } from '@/test/utils';

const mockRequestPasswordReset = vi.fn();

vi.mock('@/services/authApi', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/services/authApi')>();
  return {
    ...actual,
    useRequestPasswordResetMutation: () => [
      mockRequestPasswordReset,
      { isLoading: false },
    ],
  };
});

describe('ForgotPasswordPage', () => {
  beforeEach(() => {
    mockRequestPasswordReset.mockReset();
  });

  it('renders forgot password form and back-to-login link', () => {
    renderWithProviders(<ForgotPasswordPage />, {
      routerInitialEntries: ['/forgot-password'],
    });

    expect(screen.getByRole('heading', { name: /forgot password/i })).toBeInTheDocument();
    expect(screen.getByLabelText(/email address/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /send reset link/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /back to sign in/i })).toHaveAttribute('href', '/login');
  });

  it('validates email format before calling the API', async () => {
    const user = userEvent.setup();
    renderWithProviders(<ForgotPasswordPage />, {
      routerInitialEntries: ['/forgot-password'],
    });

    await user.click(screen.getByRole('button', { name: /send reset link/i }));
    expect(screen.getByText(/email address is required/i)).toBeInTheDocument();
    expect(mockRequestPasswordReset).not.toHaveBeenCalled();

    await user.type(screen.getByLabelText(/email address/i), 'invalid-email');
    await user.click(screen.getByRole('button', { name: /send reset link/i }));
    expect(screen.getByText(/please enter a valid email address/i)).toBeInTheDocument();
    expect(mockRequestPasswordReset).not.toHaveBeenCalled();
  });

  it('submits email, shows neutral confirmation state, and lets user retry', async () => {
    const user = userEvent.setup();
    mockRequestPasswordReset.mockReturnValue({
      unwrap: vi.fn().mockResolvedValue({
        message:
          'If a customer account exists with that email address, password reset instructions have been sent.',
      }),
    });

    renderWithProviders(<ForgotPasswordPage />, {
      routerInitialEntries: ['/forgot-password'],
    });

    await user.type(screen.getByLabelText(/email address/i), '  customer@example.com ');
    await user.click(screen.getByRole('button', { name: /send reset link/i }));

    await waitFor(() => {
      expect(mockRequestPasswordReset).toHaveBeenCalledWith({
        email: 'customer@example.com',
      });
    });

    expect(screen.getByRole('heading', { name: /check your email/i })).toBeInTheDocument();
    expect(screen.getByText(/if a customer account exists with that email address/i)).toBeInTheDocument();
    expect(screen.getByText('customer@example.com')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /try a different email/i }));
    expect(screen.getByRole('heading', { name: /forgot password/i })).toBeInTheDocument();
  });

  it('displays server error when request fails', async () => {
    const user = userEvent.setup();
    mockRequestPasswordReset.mockReturnValue({
      unwrap: vi.fn().mockRejectedValue({
        data: { detail: 'Too many requests. Please wait a minute.' },
      }),
    });

    renderWithProviders(<ForgotPasswordPage />, {
      routerInitialEntries: ['/forgot-password'],
    });

    await user.type(screen.getByLabelText(/email address/i), 'customer@example.com');
    await user.click(screen.getByRole('button', { name: /send reset link/i }));

    await waitFor(() => {
      expect(screen.getByText(/too many requests\. please wait a minute\./i)).toBeInTheDocument();
    });
  });
});
