import React from 'react';
import { AlertCircle, CheckCircle2, Info, XCircle } from 'lucide-react';

interface AlertProps {
  type?: 'info' | 'success' | 'warning' | 'error';
  title?: string;
  children: React.ReactNode;
  className?: string;
}

export const Alert: React.FC<AlertProps> = ({
  type = 'info',
  title,
  children,
  className = '',
}) => {
  const styles = {
    info: {
      container: 'bg-blue-50 dark:bg-blue-950/50 border-blue-200 dark:border-blue-800 text-blue-900 dark:text-blue-200',
      icon: <Info className="w-5 h-5 text-blue-600 dark:text-blue-400 flex-shrink-0" />,
    },
    success: {
      container: 'bg-green-50 dark:bg-emerald-950/50 border-green-200 dark:border-emerald-800 text-green-900 dark:text-emerald-200',
      icon: <CheckCircle2 className="w-5 h-5 text-green-600 dark:text-emerald-400 flex-shrink-0" />,
    },
    warning: {
      container: 'bg-amber-50 dark:bg-amber-950/50 border-amber-200 dark:border-amber-800 text-amber-900 dark:text-amber-200',
      icon: <AlertCircle className="w-5 h-5 text-amber-600 dark:text-amber-400 flex-shrink-0" />,
    },
    error: {
      container: 'bg-red-50 dark:bg-rose-950/50 border-red-200 dark:border-rose-800 text-red-900 dark:text-rose-200',
      icon: <XCircle className="w-5 h-5 text-red-600 dark:text-rose-400 flex-shrink-0" />,
    },
  };

  const current = styles[type];

  return (
    <div
      role="alert"
      className={`p-4 border rounded-lg flex items-start gap-3 ${current.container} ${className}`}
    >
      {current.icon}
      <div className="text-sm flex-1 min-w-0 break-words">
        {title && <h5 className="font-semibold mb-0.5">{title}</h5>}
        <div>{children}</div>
      </div>
    </div>
  );
};
