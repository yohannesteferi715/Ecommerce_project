import React from 'react';
import { CheckCircle2, AlertCircle, Loader2, Wrench } from 'lucide-react';
import type { ToolExecutionSummary } from '@/types/ai';

interface ToolExecutionIndicatorProps {
  isLoading?: boolean;
  loadingLabel?: string;
  executions?: ToolExecutionSummary[];
}

export const ToolExecutionIndicator: React.FC<ToolExecutionIndicatorProps> = ({
  isLoading = false,
  loadingLabel = 'Checking your orders...',
  executions = [],
}) => {
  if (isLoading) {
    return (
      <div
        role="status"
        aria-live="polite"
        className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-brand-50 dark:bg-brand-950/60 border border-brand-200 dark:border-brand-800/80 text-xs font-medium text-brand-700 dark:text-brand-300"
      >
        <Loader2 className="w-3.5 h-3.5 animate-spin flex-shrink-0" />
        <span>{loadingLabel}</span>
      </div>
    );
  }

  if (!executions || executions.length === 0) {
    return null;
  }

  return (
    <div className="flex flex-wrap gap-1.5 mt-2" aria-label="Completed tool checks">
      {executions.map((exec, idx) => {
        const ok = exec.status === 'success';
        return (
          <span
            key={`${exec.tool_name}-${idx}`}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-medium border ${
              ok
                ? 'bg-emerald-50/80 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800/60 text-emerald-700 dark:text-emerald-300'
                : 'bg-amber-50/80 dark:bg-amber-950/40 border-amber-200 dark:border-amber-800/60 text-amber-700 dark:text-amber-300'
            }`}
          >
            {ok ? (
              <CheckCircle2 className="w-3 h-3 flex-shrink-0" />
            ) : exec.status === 'not_found' ? (
              <AlertCircle className="w-3 h-3 flex-shrink-0" />
            ) : (
              <Wrench className="w-3 h-3 flex-shrink-0" />
            )}
            <span>{exec.label || exec.tool_name}</span>
          </span>
        );
      })}
    </div>
  );
};
