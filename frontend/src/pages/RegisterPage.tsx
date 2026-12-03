import React, { useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { UserPlus } from 'lucide-react';
import { useRegisterMutation } from '@/services/authApi';
import { useAppDispatch } from '@/store/hooks';
import { setCredentials } from '@/store/slices/authSlice';
import type { User } from '@/types/auth';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Alert } from '@/components/ui/Alert';
import { Card, CardBody, CardHeader } from '@/components/ui/Card';
import { GoogleLoginButton } from '@/components/auth/GoogleLoginButton';

export const RegisterPage: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const dispatch = useAppDispatch();
  const locationState = location.state as { from?: { pathname: string } } | null;
  const redirectQuery = searchParams.get('redirect');
  const safeRedirectQuery =
    redirectQuery && redirectQuery.startsWith('/') && !redirectQuery.startsWith('//')
      ? redirectQuery
      : null;
  const [registerUser, { isLoading }] = useRegisterMutation();

  const [formData, setFormData] = useState({
    fullName: '',
    email: '',
    password: '',
    password2: '',
  });

  const [fieldErrors, setFieldErrors] = useState<{ [key: string]: string }>({});
  const [generalError, setGeneralError] = useState<string | null>(null);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    // Clear error for field on change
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

    if (!formData.fullName.trim()) {
      errors.fullName = 'Full name is required';
    }

    if (!formData.email.trim()) {
      errors.email = 'Email address is required';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email)) {
      errors.email = 'Please enter a valid email address';
    }

    if (!formData.password) {
      errors.password = 'Password is required';
    } else if (formData.password.length < 8) {
      errors.password = 'Password must be at least 8 characters long';
    }

    if (!formData.password2) {
      errors.password2 = 'Please confirm your password';
    } else if (formData.password !== formData.password2) {
      errors.password2 = 'Passwords do not match';
    }

    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setGeneralError(null);

    if (!validate()) {
      return;
    }

    try {
      const response = await registerUser({
        full_name: formData.fullName.trim(),
        email: formData.email.trim(),
        password: formData.password,
        password2: formData.password2,
      }).unwrap();

      const userPayload: User = response.user || {
        email: response.email || formData.email.trim(),
        full_name: response.full_name || formData.fullName.trim(),
      };

      // Automatically authenticate the registered user into Redux store
      dispatch(setCredentials(userPayload));

      // Redirect immediately to redirect query param, landing page, or original target
      const target = safeRedirectQuery || locationState?.from?.pathname;
      const destination =
        target && target !== '/login' && target !== '/register' ? target : '/';

      navigate(destination, { replace: true });
    } catch (err: unknown) {
      if (typeof err === 'object' && err !== null && 'data' in err) {
        const errorData = (err as { data: Record<string, unknown> }).data;
        const newFieldErrors: { [key: string]: string } = {};

        if (typeof errorData === 'object' && errorData !== null) {
          Object.entries(errorData).forEach(([key, val]) => {
            const message = Array.isArray(val)
              ? val.join(' ')
              : typeof val === 'string'
              ? val
              : 'Invalid input';

            if (key === 'email') newFieldErrors.email = message;
            else if (key === 'full_name') newFieldErrors.fullName = message;
            else if (key === 'password') newFieldErrors.password = message;
            else if (key === 'password2') newFieldErrors.password2 = message;
            else if (key === 'detail') setGeneralError(message);
            else setGeneralError(message);
          });
        }
        setFieldErrors(newFieldErrors);
      } else {
        setGeneralError('An unexpected network error occurred. Please try again.');
      }
    }
  };

  return (
    <div className="max-w-md mx-auto py-8">
      <Card>
        <CardHeader className="text-center space-y-1">
          <div className="w-12 h-12 rounded-full bg-brand-50 dark:bg-brand-950/60 text-brand-600 dark:text-brand-400 flex items-center justify-center mx-auto mb-2">
            <UserPlus className="w-6 h-6" />
          </div>
          <h2 className="text-2xl font-bold text-gray-900 dark:text-slate-100">Create an Account</h2>
          <p className="text-sm text-gray-500 dark:text-slate-400">
            Join YoShop for instant checkout and order tracking
          </p>
        </CardHeader>

        <CardBody>
          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            {generalError && (
              <Alert type="error" title="Registration failed">
                {generalError}
              </Alert>
            )}

              <Input
                label="Full Name"
                id="fullName"
                name="fullName"
                type="text"
                required
                placeholder="Jane Doe"
                value={formData.fullName}
                onChange={handleChange}
                error={fieldErrors.fullName}
                disabled={isLoading}
                autoComplete="name"
              />

              <Input
                label="Email Address"
                id="email"
                name="email"
                type="email"
                required
                placeholder="jane@example.com"
                value={formData.email}
                onChange={handleChange}
                error={fieldErrors.email}
                disabled={isLoading}
                autoComplete="email"
              />

              <Input
                label="Password"
                id="password"
                name="password"
                type="password"
                required
                placeholder="At least 8 characters"
                value={formData.password}
                onChange={handleChange}
                error={fieldErrors.password}
                disabled={isLoading}
                autoComplete="new-password"
              />

              <Input
                label="Confirm Password"
                id="password2"
                name="password2"
                type="password"
                required
                placeholder="Re-enter your password"
                value={formData.password2}
                onChange={handleChange}
                error={fieldErrors.password2}
                disabled={isLoading}
                autoComplete="new-password"
              />

              <Button
                type="submit"
                variant="primary"
                size="lg"
                isLoading={isLoading}
                className="w-full mt-2"
              >
                Create Account
              </Button>

              <div className="relative my-4">
                <div className="absolute inset-0 flex items-center">
                  <div className="w-full border-t border-gray-200 dark:border-slate-800" />
                </div>
                <div className="relative flex justify-center text-sm">
                  <span className="px-2 bg-white dark:bg-slate-900 text-gray-500 dark:text-slate-400">Or sign up with</span>
                </div>
              </div>

              <GoogleLoginButton
                text="Sign up with Google"
                onError={(msg) => setGeneralError(msg)}
              />

              <div className="text-center pt-2">
                <p className="text-sm text-gray-600 dark:text-slate-400">
                  Already have an account?{' '}
                  <Link
                    to={safeRedirectQuery ? `/login?redirect=${encodeURIComponent(safeRedirectQuery)}` : '/login'}
                    className="font-medium text-brand-600 dark:text-brand-400 hover:text-brand-700 dark:hover:text-brand-300 underline"
                  >
                    Log In
                  </Link>
                </p>
              </div>
            </form>
        </CardBody>
      </Card>
    </div>
  );
};
