import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, KeyRound, MailCheck } from 'lucide-react';
import { useRequestPasswordResetMutation } from '@/services/authApi';
import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { Card, CardBody, CardHeader } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { parseApiError } from '@/utils/apiErrors';

const DEFAULT_SUCCESS_MESSAGE =
  'If a customer account exists with that email address, password reset instructions have been sent.';

export const ForgotPasswordPage: React.FC = () => {
  const [requestPasswordReset, { isLoading }] = useRequestPasswordResetMutation();

  const [email, setEmail] = useState('');
  const [emailError, setEmailError] = useState<string | undefined>(undefined);
  const [generalError, setGeneralError] = useState<string | null>(null);
  const [submittedEmail, setSubmittedEmail] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string>(DEFAULT_SUCCESS_MESSAGE);

  const handleEmailChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setEmail(e.target.value);
    if (emailError) {
      setEmailError(undefined);
    }
  };

  const validate = (): string | null => {
    const trimmed = email.trim();
    if (!trimmed) {
      setEmailError('Email address is required');
      return null;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
      setEmailError('Please enter a valid email address');
      return null;
    }
    setEmailError(undefined);
    return trimmed;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setGeneralError(null);

    const validatedEmail = validate();
    if (!validatedEmail) {
      return;
    }

    try {
      const response = await requestPasswordReset({ email: validatedEmail }).unwrap();
      setSuccessMessage(response.message || DEFAULT_SUCCESS_MESSAGE);
      setSubmittedEmail(validatedEmail);
    } catch (err: unknown) {
      const parsed = parseApiError(
        err,
        'Unable to process your request right now. Please try again.',
        { email: 'email' },
      );
      if (parsed.fieldErrors.email) {
        setEmailError(parsed.fieldErrors.email);
      }
      if (parsed.generalError) {
        setGeneralError(parsed.generalError);
      }
    }
  };

  const handleResetForm = () => {
    setSubmittedEmail(null);
    setGeneralError(null);
    setEmailError(undefined);
  };

  return (
    <div className="max-w-md mx-auto py-6 sm:py-8 min-w-0">
      <Card>
        <CardHeader className="text-center space-y-1">
          <div className="w-12 h-12 rounded-full bg-brand-50 dark:bg-brand-950/60 text-brand-600 dark:text-brand-400 flex items-center justify-center mx-auto mb-2">
            {submittedEmail ? <MailCheck className="w-6 h-6" /> : <KeyRound className="w-6 h-6" />}
          </div>
          <h2 className="text-2xl font-bold text-gray-900 dark:text-slate-100">
            {submittedEmail ? 'Check Your Email' : 'Forgot Password'}
          </h2>
          <p className="text-sm text-gray-500 dark:text-slate-400 break-words">
            {submittedEmail
              ? 'Follow the link in your inbox to set a new password'
              : "Enter your customer email address and we'll send you a reset link"}
          </p>
        </CardHeader>

        <CardBody>
          {submittedEmail ? (
            <div className="space-y-4">
              <Alert type="success" title="Reset instructions sent">
                <p>{successMessage}</p>
              </Alert>

              <p className="text-sm text-gray-600 dark:text-slate-400 break-words">
                Submitted email:{' '}
                <span className="font-medium text-gray-900 dark:text-slate-100 break-all">
                  {submittedEmail}
                </span>
              </p>

              <p className="text-xs text-gray-500 dark:text-slate-400">
                Didn&apos;t see it? Check your spam folder or verify you used the email registered to
                your customer account.
              </p>

              <div className="space-y-2 pt-2">
                <Button
                  type="button"
                  variant="outline"
                  size="lg"
                  className="w-full"
                  onClick={handleResetForm}
                >
                  Try a Different Email
                </Button>

                <Link
                  to="/login"
                  className="inline-flex items-center justify-center gap-2 w-full py-2.5 text-sm font-medium text-brand-600 dark:text-brand-400 hover:underline"
                >
                  <ArrowLeft className="w-4 h-4" />
                  Back to Sign In
                </Link>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4" noValidate>
              {generalError && (
                <Alert type="error" title="Request failed">
                  {generalError}
                </Alert>
              )}

              <Input
                label="Email Address"
                id="email"
                name="email"
                type="email"
                required
                placeholder="you@example.com"
                value={email}
                onChange={handleEmailChange}
                error={emailError}
                disabled={isLoading}
                autoComplete="email"
              />

              <Button
                type="submit"
                variant="primary"
                size="lg"
                isLoading={isLoading}
                className="w-full mt-2"
              >
                Send Reset Link
              </Button>
            </form>
          )}

          {!submittedEmail && (
            <div className="mt-6 pt-5 border-t border-gray-100 dark:border-slate-800 text-center">
              <Link
                to="/login"
                className="inline-flex items-center gap-1.5 text-sm font-medium text-brand-600 dark:text-brand-400 hover:underline"
              >
                <ArrowLeft className="w-4 h-4" />
                Back to Sign In
              </Link>
            </div>
          )}
        </CardBody>
      </Card>
    </div>
  );
};
