import React, { useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { LogIn } from 'lucide-react';
import { useLoginMutation } from '@/services/authApi';
import { useAppDispatch } from '@/store/hooks';
import { setCredentials } from '@/store/slices/authSlice';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Alert } from '@/components/ui/Alert';
import { Card, CardBody, CardHeader } from '@/components/ui/Card';
import { GoogleLoginButton } from '@/components/auth/GoogleLoginButton';

interface LocationState {
  from?: { pathname: string };
  successMessage?: string;
  email?: string;
}

export const LoginPage: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const dispatch = useAppDispatch();
  const locationState = location.state as LocationState | null;
  const redirectQuery = searchParams.get('redirect');
  const safeRedirectQuery =
    redirectQuery && redirectQuery.startsWith('/') && !redirectQuery.startsWith('//')
      ? redirectQuery
      : null;

  const [loginUser, { isLoading }] = useLoginMutation();

  const [formData, setFormData] = useState({
    email: locationState?.email || '',
    password: '',
  });

  const [fieldErrors, setFieldErrors] = useState<{ [key: string]: string }>({});
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successNotice, setSuccessNotice] = useState<string | null>(
    locationState?.successMessage || null
  );

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    if (fieldErrors[name]) {
      setFieldErrors((prev) => {
        const updated = { ...prev };
        delete updated[name];
        return updated;
      });
    }
  };

  const validate = (): boolean => {
    const errors: { [key: string]: string } = {};

    if (!formData.email.trim()) {
      errors.email = 'Email address is required';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email)) {
      errors.email = 'Please enter a valid email address';
    }

    if (!formData.password) {
      errors.password = 'Password is required';
    }

    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setSuccessNotice(null);

    if (!validate()) {
      return;
    }

    try {
      const response = await loginUser({
        email: formData.email.trim(),
        password: formData.password,
      }).unwrap();

      // Update Redux auth state
      dispatch(setCredentials(response.user));

      // Navigate to explicit redirect param, previous target, or home
      const destination = safeRedirectQuery || locationState?.from?.pathname || '/';
      navigate(destination, { replace: true });
    } catch (err: unknown) {
      if (typeof err === 'object' && err !== null && 'data' in err) {
        const errorData = (err as { data: Record<string, unknown> }).data;
        if (typeof errorData === 'object' && errorData !== null) {
          if ('detail' in errorData && typeof errorData.detail === 'string') {
            setErrorMessage(errorData.detail);
          } else if ('non_field_errors' in errorData) {
            const nfe = errorData.non_field_errors;
            setErrorMessage(Array.isArray(nfe) ? nfe.join(' ') : String(nfe));
          } else {
            setErrorMessage('Unable to log in with provided credentials.');
          }
        } else {
          setErrorMessage('Unable to log in with provided credentials.');
        }
      } else {
        setErrorMessage('A network error occurred. Please try again.');
      }
    }
  };

  return (
    <div className="max-w-md mx-auto py-8">
      <Card>
        <CardHeader className="text-center space-y-1">
          <div className="w-12 h-12 rounded-full bg-brand-50 dark:bg-brand-950/60 text-brand-600 dark:text-brand-400 flex items-center justify-center mx-auto mb-2">
            <LogIn className="w-6 h-6" />
          </div>
          <h2 className="text-2xl font-bold text-gray-900 dark:text-slate-100">Welcome Back</h2>
          <p className="text-sm text-gray-500 dark:text-slate-400">
            Sign in to access your cart, checkout, and order history
          </p>
        </CardHeader>

        <CardBody>
          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            {successNotice && (
              <Alert type="success" title="Success">
                {successNotice}
              </Alert>
            )}

            {errorMessage && (
              <Alert type="error" title="Login Failed">
                {errorMessage}
              </Alert>
            )}

            {/* Hidden dummy inputs to prevent browser password managers from autofilling admin credentials into the customer login form */}
            <div
              style={{
                position: 'absolute',
                opacity: 0,
                height: 0,
                width: 0,
                zIndex: -1,
                overflow: 'hidden',
              }}
              aria-hidden="true"
            >
              <input type="text" name="fake_username_autofill" tabIndex={-1} autoComplete="off" />
              <input type="password" name="fake_password_autofill" tabIndex={-1} autoComplete="off" />
            </div>

            <Input
              label="Email Address"
              id="email"
              name="email"
              type="email"
              required
              placeholder="you@example.com"
              value={formData.email}
              onChange={handleChange}
              error={fieldErrors.email}
              disabled={isLoading}
              autoComplete="username"
            />

            <div>
              <Input
                label="Password"
                id="password"
                name="password"
                type="password"
                required
                placeholder="Enter your password"
                value={formData.password}
                onChange={handleChange}
                error={fieldErrors.password}
                disabled={isLoading}
                autoComplete="current-password"
              />
              <div className="mt-1.5 flex justify-end">
                <Link
                  to="/forgot-password"
                  className="text-sm font-medium text-brand-600 dark:text-brand-400 hover:underline"
                >
                  Forgot password?
                </Link>
              </div>
            </div>

            <Button
              type="submit"
              variant="primary"
              size="lg"
              isLoading={isLoading}
              className="w-full mt-2"
            >
              Sign In
            </Button>

            <div className="relative my-4">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t border-gray-200 dark:border-slate-800" />
              </div>
              <div className="relative flex justify-center text-sm">
                <span className="px-2 bg-white dark:bg-slate-900 text-gray-500 dark:text-slate-400">Or continue with</span>
              </div>
            </div>

            <GoogleLoginButton onError={(msg) => setErrorMessage(msg)} />

            <div className="text-center pt-2">
              <p className="text-sm text-gray-600 dark:text-slate-400">
                Don't have an account?{' '}
                <Link
                  to={safeRedirectQuery ? `/register?redirect=${encodeURIComponent(safeRedirectQuery)}` : '/register'}
                  className="font-medium text-brand-600 dark:text-brand-400 hover:text-brand-700 dark:hover:text-brand-300 underline"
                >
                  Create an Account
                </Link>
              </p>
            </div>
          </form>
        </CardBody>
      </Card>
    </div>
  );
};
