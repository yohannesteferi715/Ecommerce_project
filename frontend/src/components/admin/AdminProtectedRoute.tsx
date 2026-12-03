import React from 'react';
import { Navigate, Outlet, Link } from 'react-router-dom';
import { useAppSelector } from '@/store/hooks';
import {
  selectIsAuthenticated,
  selectCurrentUser,
  selectIsHydrating,
} from '@/store/slices/authSlice';
import { ShieldAlert, ArrowLeft, LogIn } from 'lucide-react';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';

export const AdminProtectedRoute: React.FC = () => {
  const isAuthenticated = useAppSelector(selectIsAuthenticated);
  const user = useAppSelector(selectCurrentUser);
  const isHydrating = useAppSelector(selectIsHydrating);

  if (isHydrating) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4 text-center bg-slate-900 text-white">
        <div className="flex flex-col items-center gap-3">
          <LoadingSpinner size="lg" className="text-purple-500" />
          <p className="text-sm font-medium text-slate-400">Verifying administrator session...</p>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/admin/login" replace />;
  }

  if (!user?.is_staff) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4 bg-slate-50 dark:bg-slate-950">
        <div className="max-w-md w-full bg-white dark:bg-slate-900 rounded-3xl shadow-xl border border-slate-200 dark:border-slate-800 p-5 sm:p-8 text-center space-y-5">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-rose-50 dark:bg-rose-950/40 text-rose-600 flex items-center justify-center shadow-xs">
            <ShieldAlert className="w-7 h-7" />
          </div>
          <div className="space-y-1.5">
            <h2 className="text-xl font-extrabold text-slate-900 dark:text-white">
              Restricted Admin Area
            </h2>
            <p className="text-sm text-slate-500 dark:text-slate-400 break-words">
              You are signed in as <span className="font-semibold text-slate-800 dark:text-slate-200 break-all">{user?.email}</span>, but this account does not have staff privileges.
            </p>
          </div>
          <div className="pt-2 flex flex-col gap-2.5">
            <Link
              to="/admin/login"
              className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-semibold text-sm transition-colors shadow-xs"
            >
              <LogIn className="w-4 h-4" /> Sign In as Administrator
            </Link>
            <Link
              to="/"
              className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-semibold text-sm transition-colors"
            >
              <ArrowLeft className="w-4 h-4" /> Return to Marketplace Store
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return <Outlet />;
};
