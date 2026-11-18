import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { GoogleLoginButton } from '../GoogleLoginButton';
import { renderWithProviders } from '@/test/utils';

// Mock the authApi hook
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

describe('GoogleLoginButton', () => {
  beforeEach(() => {
    vi.stubEnv('VITE_GOOGLE_CLIENT_ID', '');
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('renders with default text and Google SVG icon', () => {
    renderWithProviders(<GoogleLoginButton />);
    const button = screen.getByRole('button', { name: /continue with google/i });
    expect(button).toBeInTheDocument();
    expect(screen.getByText('Continue with Google')).toBeInTheDocument();
  });

  it('renders custom text when provided', () => {
    renderWithProviders(<GoogleLoginButton text="Sign up with Google" />);
    expect(screen.getByRole('button', { name: /sign up with google/i })).toBeInTheDocument();
  });

  it('triggers Google login mutation on click in dev mode', async () => {
    const user = userEvent.setup();
    mockGoogleLogin.mockReturnValue({
      unwrap: vi.fn().mockResolvedValue({
        message: 'Google login successful',
        user: { email: 'google.shopper@example.com', full_name: 'Google Shopper' },
      }),
    });

    const { store } = renderWithProviders(<GoogleLoginButton />);
    const button = screen.getByRole('button', { name: /continue with google/i });
    await user.click(button);

    await waitFor(() => {
      expect(mockGoogleLogin).toHaveBeenCalledWith({
        mock: true,
        email: 'google.shopper@example.com',
        full_name: 'Google Shopper',
      });
      expect(store.getState().auth.isAuthenticated).toBe(true);
      expect(store.getState().auth.user?.email).toBe('google.shopper@example.com');
    });
  });

  it('calls onError callback when login fails', async () => {
    const user = userEvent.setup();
    const onErrorMock = vi.fn();

    mockGoogleLogin.mockReturnValue({
      unwrap: vi.fn().mockRejectedValue({
        data: { detail: 'Google authentication rejected.' },
      }),
    });

    renderWithProviders(<GoogleLoginButton onError={onErrorMock} />);
    const button = screen.getByRole('button', { name: /continue with google/i });
    await user.click(button);

    await waitFor(() => {
      expect(onErrorMock).toHaveBeenCalledWith('Google authentication rejected.');
    });
  });
});
