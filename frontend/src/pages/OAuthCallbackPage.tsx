import React, { useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams, Link } from 'react-router-dom';
import { useGoogleLoginMutation } from '@/services/authApi';
import { useAppDispatch } from '@/store/hooks';
import { setCredentials } from '@/store/slices/authSlice';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';

export const OAuthCallbackPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const dispatch = useAppDispatch();
  const [googleLogin] = useGoogleLoginMutation();
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const handledRef = useRef(false);

  useEffect(() => {
    if (handledRef.current) return;
    handledRef.current = true;

    const code = searchParams.get('code');
    const error = searchParams.get('error');

    if (error) {
      setErrorMessage(`Google authentication was cancelled or failed: ${error}`);
      return;
    }

    if (!code) {
      setErrorMessage('No authorization code was received from Google.');
      return;
    }

    const processAuth = async () => {
      try {
        const response = await googleLogin({ code }).unwrap();
        dispatch(setCredentials(response.user));
        
        const returnTo = sessionStorage.getItem('oauth_return_to') || '/';
        sessionStorage.removeItem('oauth_return_to');
        navigate(returnTo, { replace: true });
      } catch (err: unknown) {
        const errorObj = err as { data?: { detail?: string; non_field_errors?: string[] }; error?: string };
        setErrorMessage(
          errorObj.data?.detail ||
            errorObj.data?.non_field_errors?.[0] ||
            errorObj.error ||
            'Failed to authenticate with Google. Please try again.'
        );
      }
    };

    processAuth();
  }, [searchParams, googleLogin, dispatch, navigate]);

  return (
    <div className="min-h-[60vh] flex items-center justify-center px-4 py-12">
      <div className="max-w-md w-full bg-white dark:bg-slate-800 rounded-xl shadow-lg border border-slate-200 dark:border-slate-700 p-8 text-center">
        {errorMessage ? (
          <div className="space-y-4">
            <Alert type="error" title="Authentication Error">
              {errorMessage}
            </Alert>
            <div className="pt-2 flex justify-center gap-3">
              <Link to="/login">
                <Button variant="primary">Return to Sign In</Button>
              </Link>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <LoadingSpinner size="lg" />
            <h2 className="text-xl font-semibold text-slate-900 dark:text-white">
              Completing Google Sign In...
            </h2>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Please wait while we verify your Google credentials and prepare your account.
            </p>
          </div>
        )}
      </div>
    </div>
  );
};
