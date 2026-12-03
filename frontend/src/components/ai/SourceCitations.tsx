import React, { useState } from 'react';
import { BookOpen, ChevronDown, ChevronUp, FileText } from 'lucide-react';
import type { SourceReference } from '@/types/ai';

interface SourceCitationsProps {
  sources: SourceReference[];
}

export const SourceCitations: React.FC<SourceCitationsProps> = ({ sources }) => {
  const [expanded, setExpanded] = useState(false);

  if (!sources || sources.length === 0) {
    return null;
  }

  return (
    <div className="mt-3 pt-2.5 border-t border-slate-200/80 dark:border-slate-700/80">
      <button
        type="button"
        onClick={() => setExpanded((prev) => !prev)}
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-brand-700 dark:text-brand-300 hover:underline"
        aria-expanded={expanded}
      >
        <BookOpen className="w-3.5 h-3.5" />
        <span>Sources ({sources.length})</span>
        {expanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
      </button>

      {expanded && (
        <ul className="mt-2 space-y-2" aria-label="Source References">
          {sources.map((src, index) => (
            <li
              key={`${src.chunk_id || src.document_id}-${index}`}
              className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/90 dark:bg-slate-800/70 p-2.5 text-xs space-y-1"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 min-w-0">
                <div className="flex items-center gap-1.5 font-semibold text-slate-800 dark:text-slate-100 min-w-0">
                  <FileText className="w-3.5 h-3.5 text-brand-600 dark:text-brand-400 flex-shrink-0" />
                  <span className="break-words">{src.title}</span>
                </div>
                <span className="px-2 py-0.5 rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-[10px] font-medium text-slate-600 dark:text-slate-300 break-all">
                  {src.section_identifier}
                </span>
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Doc ID: <code className="text-[10px]">{src.document_id}</code>
                {src.category ? ` • Category: ${src.category}` : ''}
              </p>
              {src.excerpt && (
                <p className="text-slate-600 dark:text-slate-300 italic leading-relaxed">
                  &ldquo;{src.excerpt}&rdquo;
                </p>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};
