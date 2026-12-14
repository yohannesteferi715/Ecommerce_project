import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Route, Routes } from 'react-router-dom';
import { ResetPasswordPage } from '../ResetPasswordPage';
import { renderWithProviders } from '@/test/utils';

const mockValidateResetToken = vi.fn();
const mockConfirmPasswordReset = vi.fn();

vi.mock('@/services/authApi', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/services/authApi')>();
  return {
    ...actual,
    useValidateResetTokenMutation: () => [
      mockValidateResetToken,
      { isLoading: false },
    ],
    useConfirmPasswordResetMutation: () => [
      mockConfirmPasswordReset,
      { isLoading: false },
    ],
  };
});

describe('ResetPasswordPage', () => {
  beforeEach(() => {
    mockValidateResetToken.mockReset();
    mockConfirmPasswordReset.mockReset();
  });

  it('shows invalid link notice immediately when uid or token is missing', () => {
    renderWithProviders(
      <Routes>
        <Route path="/reset-password" element={<ResetPasswordPage />} />
      </Routes>,
      { routerInitialEntries: ['/reset-password'] },
    );

    expect(mockValidateResetToken).not.toHaveBeenCalled();
    expect(screen.getByText(/invalid or expired link/i)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /request a new reset link/i })).toHaveAttribute(
      'href',
      '/forgot-password',
    );
  });

  it('shows expired link state when backend token validation fails', async () => {
    mockValidateResetToken.mockReturnValue({
      unwrap: vi.fn().mockRejectedValue({
        data: { valid: false, detail: 'This password reset link is invalid or has expired.' },
      }),
    });

    renderWithProviders(<ResetPasswordPage />, {
      routerInitialEntries: ['/reset-password?uid=MQ&token=bad-token'],
    });

    await waitFor(() => {
      expect(mockValidateResetToken).toHaveBeenCalledWith({
        uid: 'MQ',
        token: 'bad-token',
      });
      expect(screen.getByText(/invalid or has expired/i)).toBeInTheDocument();
    });
  });

  it('supports show/hide password toggles, validates inputs, and displays success screen with login link', async () => {
    const user = userEvent.setup();
    mockValidateResetToken.mockReturnValue({
      unwrap: vi.fn().mockResolvedValue({
        valid: true,
        message: 'Password reset link is valid.',
      }),
    });
    mockConfirmPasswordReset.mockReturnValue({
      unwrap: vi.fn().mockResolvedValue({
        message: 'Your password has been reset successfully. You can now sign in with your new password.',
      }),
    });

    renderWithProviders(<ResetPasswordPage />, {
      routerInitialEntries: ['/reset-password?uid=MQ&token=good-token'],
    });

    const newPwdInput = await screen.findByLabelText(/^new password/i);
    const confirmPwdInput = screen.getByLabelText(/confirm new password/i);

    expect(newPwdInput).toHaveAttribute('type', 'password');
    expect(confirmPwdInput).toHaveAttribute('type', 'password');

    await user.click(screen.getByRole('button', { name: /show new password/i }));
    await user.click(screen.getByRole('button', { name: /show confirm password/i }));
    expect(newPwdInput).toHaveAttribute('type', 'text');
    expect(confirmPwdInput).toHaveAttribute('type', 'text');

    await user.click(screen.getByRole('button', { name: /hide new password/i }));
    expect(newPwdInput).toHaveAttribute('type', 'password');

    await user.type(newPwdInput, 'short');
    await user.type(confirmPwdInput, 'mismatch');
    await user.click(screen.getByRole('button', { name: /reset password/i }));

    expect(screen.getByText(/password must be at least 8 characters long/i)).toBeInTheDocument();
    expect(screen.getByText(/passwords do not match/i)).toBeInTheDocument();
    expect(mockConfirmPasswordReset).not.toHaveBeenCalled();

    await user.clear(newPwdInput);
    await user.clear(confirmPwdInput);
    await user.type(newPwdInput, 'NewStrongPass99!');
    await user.type(confirmPwdInput, 'NewStrongPass99!');
    await user.click(screen.getByRole('button', { name: /reset password/i }));

    await waitFor(() => {
      expect(mockConfirmPasswordReset).toHaveBeenCalledWith({
        uid: 'MQ',
        token: 'good-token',
        password: 'NewStrongPass99!',
        password_confirm: 'NewStrongPass99!',
      });
      expect(screen.getByText(/password reset successful/i)).toBeInTheDocument();
      expect(screen.getByRole('link', { name: /return to sign in/i })).toHaveAttribute('href', '/login');
    });
  });

  it('displays server field errors returned on password confirmation', async () => {
    const user = userEvent.setup();
    mockValidateResetToken.mockReturnValue({
      unwrap: vi.fn().mockResolvedValue({ valid: true }),
    });
    mockConfirmPasswordReset.mockReturnValue({
      unwrap: vi.fn().mockRejectedValue({
        data: { password: ['This password is too common.'] },
      }),
    });

    renderWithProviders(<ResetPasswordPage />, {
      routerInitialEntries: ['/reset-password?uid=MQ&token=good-token'],
    });

    const newPwdInput = await screen.findByLabelText(/^new password/i);
    await user.type(newPwdInput, 'password123');
    await user.type(screen.getByLabelText(/confirm new password/i), 'password123');
    await user.click(screen.getByRole('button', { name: /reset password/i }));

    await waitFor(() => {
      expect(screen.getByText(/this password is too common\./i)).toBeInTheDocument();
    });
  });
});
