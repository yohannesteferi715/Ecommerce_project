import React from 'react';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/Button';

export const NotFoundPage: React.FC = () => {
  return (
    <div className="text-center py-16 space-y-4">
      <h1 className="text-6xl font-bold text-brand-600 dark:text-brand-400">404</h1>
      <h2 className="text-2xl font-semibold text-gray-800 dark:text-slate-100">Page Not Found</h2>
      <p className="text-gray-500 dark:text-slate-400 max-w-md mx-auto">
        The page you are looking for doesn't exist or has been moved.
      </p>
      <div className="pt-4">
        <Link to="/">
          <Button variant="primary">Back to Home</Button>
        </Link>
      </div>
    </div>
  );
};
