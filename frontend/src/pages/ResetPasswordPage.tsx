import React, { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, Eye, EyeOff, ShieldCheck } from 'lucide-react';
import {
  useConfirmPasswordResetMutation,
  useValidateResetTokenMutation,
} from '@/services/authApi';
import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { Card, CardBody, CardHeader } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import { parseApiError } from '@/utils/apiErrors';

const INVALID_LINK_FALLBACK = 'This password reset link is invalid or has expired.';

export const ResetPasswordPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const uid = searchParams.get('uid')?.trim() ?? '';
  const token = searchParams.get('token')?.trim() ?? '';

  const [validateResetToken] = useValidateResetTokenMutation();
  const [confirmPasswordReset, { isLoading: isSubmitting }] = useConfirmPasswordResetMutation();

  const [linkStatus, setLinkStatus] = useState<'checking' | 'valid' | 'invalid'>(
    uid && token ? 'checking' : 'invalid',
  );
  const [linkError, setLinkError] = useState<string>(
    uid && token ? '' : INVALID_LINK_FALLBACK,
  );

  const [formData, setFormData] = useState({
    newPassword: '',
    confirmPassword: '',
  });
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [generalError, setGeneralError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!uid || !token) {
      setLinkStatus('invalid');
      setLinkError(INVALID_LINK_FALLBACK);
      return;
    }

    let cancelled = false;
    setLinkStatus('checking');
    setLinkError('');

    validateResetToken({ uid, token })
      .unwrap()
      .then((res) => {
        if (cancelled) return;
        if (res.valid) {
          setLinkStatus('valid');
        } else {
          setLinkStatus('invalid');
          setLinkError(res.detail || INVALID_LINK_FALLBACK);
        }
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        const parsed = parseApiError(err, INVALID_LINK_FALLBACK);
        setLinkStatus('invalid');
        setLinkError(parsed.generalError || INVALID_LINK_FALLBACK);
      });

    return () => {
      cancelled = true;
    };
  }, [uid, token, validateResetToken]);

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

  const validateForm = (): boolean => {
    const errors: Record<string, string> = {};

    if (!formData.newPassword) {
      errors.newPassword = 'New password is required';
    } else if (formData.newPassword.length < 8) {
      errors.newPassword = 'Password must be at least 8 characters long';
    }

    if (!formData.confirmPassword) {
      errors.confirmPassword = 'Please confirm your new password';
    } else if (formData.newPassword !== formData.confirmPassword) {
      errors.confirmPassword = 'Passwords do not match';
    }

    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setGeneralError(null);

    if (!validateForm()) {
      return;
    }

    try {
      const response = await confirmPasswordReset({
        uid,
        token,
        password: formData.newPassword,
        password_confirm: formData.confirmPassword,
      }).unwrap();

      setSuccessMessage(
        response.message ||
          'Your password has been reset successfully. You can now sign in with your new password.',
      );
      setFormData({ newPassword: '', confirmPassword: '' });
    } catch (err: unknown) {
      const parsed = parseApiError(
        err,
        'Unable to reset your password. Please try again.',
        {
          password: 'newPassword',
          password_confirm: 'confirmPassword',
          new_password: 'newPassword',
          new_password2: 'confirmPassword',
        },
      );
      setFieldErrors(parsed.fieldErrors);
      setGeneralError(parsed.generalError);
    }
  };

  const renderToggleButton = (
    shown: boolean,
    onToggle: () => void,
    label: string,
  ) => (
    <button
      type="button"
      onClick={onToggle}
      aria-label={label}
      className="p-1 rounded text-gray-500 dark:text-slate-400 hover:text-gray-700 dark:hover:text-slate-200 focus:outline-none focus:ring-2 focus:ring-brand-500"
    >
      {shown ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
    </button>
  );

  return (
    <div className="max-w-md mx-auto py-6 sm:py-8 min-w-0">
      <Card>
        <CardHeader className="text-center space-y-1">
          <div className="w-12 h-12 rounded-full bg-brand-50 dark:bg-brand-950/60 text-brand-600 dark:text-brand-400 flex items-center justify-center mx-auto mb-2">
            {successMessage ? (
              <CheckCircle2 className="w-6 h-6 text-emerald-600 dark:text-emerald-400" />
            ) : (
              <ShieldCheck className="w-6 h-6" />
            )}
          </div>
          <h2 className="text-2xl font-bold text-gray-900 dark:text-slate-100">
            {successMessage ? 'Password Updated' : 'Reset Password'}
          </h2>
          <p className="text-sm text-gray-500 dark:text-slate-400">
            {successMessage
              ? 'Your account credentials have been updated securely'
              : 'Choose a strong new password for your YoShop customer account'}
          </p>
        </CardHeader>

        <CardBody>
          {successMessage ? (
            <div className="space-y-4">
              <Alert type="success" title="Password reset successful">
                {successMessage}
              </Alert>

              <Link
                to="/login"
                className="inline-flex items-center justify-center w-full font-medium rounded-lg px-5 py-2.5 text-base bg-brand-600 text-white hover:bg-brand-700 transition-colors"
              >
                Return to Sign In
              </Link>
            </div>
          ) : (
            <>
              {linkStatus === 'checking' && (
                <div className="flex flex-col items-center justify-center py-8 space-y-3 text-center">
                  <LoadingSpinner size="lg" label="Verifying reset link..." />
                  <p className="text-sm text-gray-600 dark:text-slate-400">
                    Verifying your password reset link...
                  </p>
                </div>
              )}

              {linkStatus === 'invalid' && (
                <div className="space-y-4">
                  <Alert type="error" title="Invalid or expired link">
                    {linkError || INVALID_LINK_FALLBACK}
                  </Alert>

                  <p className="text-sm text-gray-600 dark:text-slate-400">
                    Password reset links expire for your security or after they have been used once.
                  </p>

                  <div className="space-y-2 pt-1">
                    <Link
                      to="/forgot-password"
                      className="inline-flex items-center justify-center w-full font-medium rounded-lg px-5 py-2.5 text-base bg-brand-600 text-white hover:bg-brand-700 transition-colors"
                    >
                      Request a New Reset Link
                    </Link>

                    <Link
                      to="/login"
                      className="inline-flex items-center justify-center gap-1.5 w-full py-2 text-sm font-medium text-brand-600 dark:text-brand-400 hover:underline"
                    >
                      <ArrowLeft className="w-4 h-4" />
                      Back to Sign In
                    </Link>
                  </div>
                </div>
              )}

              {linkStatus === 'valid' && (
                <>
                  <form onSubmit={handleSubmit} className="space-y-4" noValidate>
                    {generalError && (
                      <Alert type="error" title="Password reset failed">
                        <div className="space-y-2">
                          <p>{generalError}</p>
                          <Link
                            to="/forgot-password"
                            className="inline-block font-medium underline hover:no-underline"
                          >
                            Request a new reset link
                          </Link>
                        </div>
                      </Alert>
                    )}

                    <Input
                      label="New Password"
                      id="newPassword"
                      name="newPassword"
                      type={showNewPassword ? 'text' : 'password'}
                      required
                      placeholder="At least 8 characters"
                      value={formData.newPassword}
                      onChange={handleChange}
                      error={fieldErrors.newPassword}
                      helperText="Minimum 8 characters"
                      disabled={isSubmitting}
                      autoComplete="new-password"
                      rightAddon={renderToggleButton(
                        showNewPassword,
                        () => setShowNewPassword((prev) => !prev),
                        showNewPassword ? 'Hide new password' : 'Show new password',
                      )}
                    />

                    <Input
                      label="Confirm New Password"
                      id="confirmPassword"
                      name="confirmPassword"
                      type={showConfirmPassword ? 'text' : 'password'}
                      required
                      placeholder="Re-enter your new password"
                      value={formData.confirmPassword}
                      onChange={handleChange}
                      error={fieldErrors.confirmPassword}
                      disabled={isSubmitting}
                      autoComplete="new-password"
                      rightAddon={renderToggleButton(
                        showConfirmPassword,
                        () => setShowConfirmPassword((prev) => !prev),
                        showConfirmPassword ? 'Hide confirm password' : 'Show confirm password',
                      )}
                    />

                    <Button
                      type="submit"
                      variant="primary"
                      size="lg"
                      isLoading={isSubmitting}
                      className="w-full mt-2"
                    >
                      Reset Password
                    </Button>
                  </form>

                  <div className="mt-6 pt-5 border-t border-gray-100 dark:border-slate-800 text-center">
                    <Link
                      to="/login"
                      className="inline-flex items-center gap-1.5 text-sm font-medium text-brand-600 dark:text-brand-400 hover:underline"
                    >
                      <ArrowLeft className="w-4 h-4" />
                      Back to Sign In
                    </Link>
                  </div>
                </>
              )}
            </>
          )}
        </CardBody>
      </Card>
    </div>
  );
};
