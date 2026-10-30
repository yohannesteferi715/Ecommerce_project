import React, { useState } from 'react';
import { useNavigate, useLocation, Link, Navigate } from 'react-router-dom';
import { useLoginMutation } from '@/services/authApi';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import {
  setCredentials,
  selectIsAuthenticated,
  selectCurrentUser,
  selectIsHydrating,
} from '@/store/slices/authSlice';
import { ShieldCheck, Lock, Mail, ArrowLeft, KeyRound, AlertCircle } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import { EthiopianFlag } from '@/components/layout/Navbar';

export const AdminLoginPage: React.FC = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [login, { isLoading }] = useLoginMutation();
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const location = useLocation();

  const isAuthenticated = useAppSelector(selectIsAuthenticated);
  const user = useAppSelector(selectCurrentUser);
  const isHydrating = useAppSelector(selectIsHydrating);

  const from = (location.state as { from?: { pathname: string } })?.from?.pathname || '/admin/dashboard';

  // If already logged in with staff privileges, redirect directly to dashboard
  if (isAuthenticated && user?.is_staff) {
    return <Navigate to={from} replace />;
  }

  // If verifying existing session cookies, show spinner
  if (isHydrating) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-slate-900 via-slate-950 to-purple-950 text-white">
        <div className="flex flex-col items-center gap-3">
          <LoadingSpinner size="lg" className="text-purple-500" />
          <p className="text-sm font-medium text-slate-400">Verifying administrator session...</p>
        </div>
      </div>
    );
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    if (!email || !password) {
      setErrorMessage('Please enter both email and password.');
      return;
    }

    try {
      const response = await login({ email, password }).unwrap();
      const user = response.user;

      if (!user.is_staff) {
        setErrorMessage(
          'Access Denied: Your account does not have staff permissions. Please sign in with an authorized admin account.'
        );
        return;
      }

      dispatch(setCredentials(user));
      navigate(from, { replace: true });
    } catch (err: unknown) {
      const apiErr = err as { data?: { detail?: string; message?: string } };
      setErrorMessage(
        apiErr.data?.detail || apiErr.data?.message || 'Invalid administrator credentials. Please check your email and password.'
      );
    }
  };

  const handleFillDemo = () => {
    setEmail('admin@yoshop.et');
    setPassword('AdminPass123!');
    setErrorMessage(null);
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-gradient-to-br from-slate-900 via-slate-950 to-purple-950 text-white">
      {/* Decorative background glow */}
      <div className="absolute top-1/4 left-1/2 -translate-x-1/2 w-96 h-96 bg-brand-600/15 blur-3xl rounded-full pointer-events-none" />

      <div className="relative z-10 w-full max-w-md bg-slate-900/90 backdrop-blur-xl border border-slate-800 rounded-3xl p-8 sm:p-10 shadow-2xl space-y-6">
        {/* Brand Header */}
        <div className="text-center space-y-2">
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-gradient-to-tr from-brand-600 to-purple-600 text-white shadow-lg shadow-brand-500/30 mb-2">
            <ShieldCheck className="w-8 h-8" />
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
            YoShop <span className="text-brand-400">Admin</span>
          </h1>
          <p className="text-xs text-slate-400 flex items-center justify-center gap-1.5">
            <EthiopianFlag className="w-4 h-3 rounded-2xs inline-block" />
            <span>Ethiopian Marketplace Control Center</span>
          </p>
        </div>

        {/* Error Alert */}
        {errorMessage && (
          <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs flex items-start gap-2.5">
            <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5 text-rose-400" />
            <span className="leading-relaxed">{errorMessage}</span>
          </div>
        )}

        {/* Login Form */}
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider">
              Staff Email
            </label>
            <div className="relative">
              <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@yoshop.et"
                required
                className="w-full pl-10 pr-4 py-2.5 bg-slate-800/80 border border-slate-700 rounded-xl text-sm text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-brand-500 focus:border-transparent transition-all"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider">
              Password
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••••••"
                required
                className="w-full pl-10 pr-4 py-2.5 bg-slate-800/80 border border-slate-700 rounded-xl text-sm text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-brand-500 focus:border-transparent transition-all"
              />
            </div>
          </div>

          <Button
            type="submit"
            variant="primary"
            size="lg"
            isLoading={isLoading}
            className="w-full rounded-xl py-3 text-sm font-semibold shadow-lg shadow-brand-600/30"
          >
            Authenticate Staff Session
          </Button>
        </form>

        {/* Demo Credentials Helper Pill */}
        <div className="p-3.5 rounded-2xl bg-slate-800/60 border border-slate-700/60 text-center space-y-2">
          <p className="text-xs text-slate-400 font-medium">Quick Developer / Admin Sign In:</p>
          <button
            type="button"
            onClick={handleFillDemo}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-brand-500/20 text-brand-300 hover:bg-brand-500/30 text-xs font-semibold transition-colors border border-brand-500/30"
          >
            <KeyRound className="w-3.5 h-3.5" /> Auto-fill Demo Admin
          </button>
        </div>

        {/* Back Link */}
        <div className="text-center pt-2">
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-xs text-slate-400 hover:text-white transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Back to Storefront
          </Link>
        </div>
      </div>
    </div>
  );
};
