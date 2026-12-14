import React, { useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useGoogleLoginMutation } from '@/services/authApi';
import { useAppDispatch } from '@/store/hooks';
import { setCredentials } from '@/store/slices/authSlice';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';

interface GoogleLoginButtonProps {
  text?: string;
  onError?: (error: string) => void;
  className?: string;
}

export const GoogleLoginButton: React.FC<GoogleLoginButtonProps> = ({
  text = 'Continue with Google',
  onError,
  className = '',
}) => {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const location = useLocation();
  const [googleLogin, { isLoading }] = useGoogleLoginMutation();
  const [isRedirecting, setIsRedirecting] = useState(false);

  const [searchParams] = (() => {
    try {
      return [new URLSearchParams(location.search)];
    } catch {
      return [new URLSearchParams()];
    }
  })();

  const getSafeRedirectPath = (): string => {
    const queryRedirect = searchParams.get('redirect');
    if (queryRedirect && queryRedirect.startsWith('/') && !queryRedirect.startsWith('//')) {
      return queryRedirect;
    }
    const stateFrom = (location.state as { from?: { pathname: string } })?.from?.pathname;
    if (stateFrom && stateFrom.startsWith('/') && !stateFrom.startsWith('//')) {
      return stateFrom;
    }
    return '/';
  };

  const handleGoogleClick = async () => {
    const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID;

    // If client ID is present and configured, initiate real Google OAuth redirect flow
    if (clientId && clientId !== 'dummy-google-client-id' && clientId !== 'demo-google-client-id.apps.googleusercontent.com') {
      setIsRedirecting(true);
      const redirectUri = `${window.location.origin}/oauth/callback`;
      const scope = encodeURIComponent('email profile openid');
      const authUrl = `https://accounts.google.com/o/oauth2/v2/auth?client_id=${clientId}&redirect_uri=${encodeURIComponent(
        redirectUri
      )}&response_type=code&scope=${scope}&access_type=offline&prompt=consent`;
      
      // Save origin path for callback redirect
      sessionStorage.setItem('oauth_return_to', getSafeRedirectPath());
      window.location.href = authUrl;
      return;
    }

    if (import.meta.env.PROD) {
      if (onError) {
        onError('Google Sign-In is not configured for this environment.');
      }
      return;
    }

    // Otherwise, utilize development social authentication mode
    try {
      const response = await googleLogin({
        mock: true,
        email: 'google.shopper@example.com',
        full_name: 'Google Shopper',
      }).unwrap();

      dispatch(setCredentials(response.user));
      navigate(getSafeRedirectPath(), { replace: true });
    } catch (err: unknown) {
      const errorObj = err as { data?: { detail?: string }; error?: string };
      const message = errorObj.data?.detail || errorObj.error || 'Google sign-in failed. Please try again.';
      if (onError) {
        onError(message);
      }
    }
  };

  return (
    <button
      type="button"
      onClick={handleGoogleClick}
      disabled={isLoading || isRedirecting}
      className={`w-full flex items-center justify-center gap-3 px-4 py-2.5 border border-slate-300 dark:border-slate-600 rounded-lg shadow-sm bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500 font-medium transition duration-150 disabled:opacity-60 disabled:cursor-not-allowed ${className}`}
      aria-label={text}
    >
      {isLoading || isRedirecting ? (
        <LoadingSpinner size="sm" />
      ) : (
        <svg className="w-5 h-5" viewBox="0 0 24 24">
          <path
            fill="#4285F4"
            d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
          />
          <path
            fill="#34A853"
            d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
          />
          <path
            fill="#FBBC05"
            d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
          />
          <path
            fill="#EA4335"
            d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
          />
        </svg>
      )}
      <span>{isLoading || isRedirecting ? 'Connecting to Google...' : text}</span>
    </button>
  );
};
