import { screen, waitFor } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import { OAuthCallbackPage } from '../OAuthCallbackPage';
import { renderWithProviders } from '@/test/utils';

const mockGoogleLogin = vi.fn();

vi.mock('@/services/authApi', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/services/authApi')>();
  return {
    ...actual,
    useGoogleLoginMutation: () => [
      mockGoogleLogin,
      { isLoading: false },
    ],
  };
});

describe('OAuthCallbackPage', () => {
  it('displays error if error param is in query string', async () => {
    renderWithProviders(<OAuthCallbackPage />, {
      routerInitialEntries: ['/oauth/callback?error=access_denied'],
    });

    expect(screen.getByText(/google authentication was cancelled or failed/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /return to sign in/i })).toBeInTheDocument();
  });

  it('displays error if code param is missing', async () => {
    renderWithProviders(<OAuthCallbackPage />, {
      routerInitialEntries: ['/oauth/callback'],
    });

    expect(screen.getByText(/no authorization code was received from google/i)).toBeInTheDocument();
  });

  it('exchanges code for user session when code is present', async () => {
    mockGoogleLogin.mockReturnValue({
      unwrap: vi.fn().mockResolvedValue({
        message: 'Google login successful',
        user: { email: 'oauth.callback@example.com', full_name: 'Callback User' },
      }),
    });

    const { store } = renderWithProviders(<OAuthCallbackPage />, {
      routerInitialEntries: ['/oauth/callback?code=mock_oauth_code_123'],
    });

    await waitFor(() => {
      expect(mockGoogleLogin).toHaveBeenCalledWith({
        code: 'mock_oauth_code_123',
      });
      expect(store.getState().auth.isAuthenticated).toBe(true);
      expect(store.getState().auth.user?.email).toBe('oauth.callback@example.com');
    });
  });
});
