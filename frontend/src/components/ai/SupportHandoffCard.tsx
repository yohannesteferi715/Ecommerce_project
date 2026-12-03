import React from 'react';
import { Headphones, Mail, Phone } from 'lucide-react';
import type { HandoffInfo } from '@/types/ai';

interface SupportHandoffCardProps {
  handoff?: HandoffInfo | null;
}

export const SupportHandoffCard: React.FC<SupportHandoffCardProps> = ({ handoff }) => {
  if (!handoff?.required || !handoff.contacts) {
    return null;
  }

  const { phones = [], emails = [] } = handoff.contacts;
  if (phones.length === 0 && emails.length === 0) {
    return null;
  }

  return (
    <div
      className="mt-3 rounded-xl border border-amber-200 dark:border-amber-800/70 bg-amber-50/90 dark:bg-amber-950/30 p-3 text-xs space-y-2"
      role="region"
      aria-label="Human Customer Support Contacts"
    >
      <div className="flex items-center gap-2 font-semibold text-amber-900 dark:text-amber-200">
        <Headphones className="w-4 h-4 text-amber-600 dark:text-amber-400 flex-shrink-0" />
        <span>Contact Human Customer Support</span>
      </div>

      <div className="flex flex-wrap gap-2">
        {phones.map((phone) => (
          <a
            key={phone}
            href={`tel:${phone.replace(/\s+/g, '')}`}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-amber-200 dark:border-amber-800 text-slate-800 dark:text-slate-100 hover:border-brand-500 transition-colors font-medium"
          >
            <Phone className="w-3.5 h-3.5 text-brand-600 dark:text-brand-400" />
            <span>{phone}</span>
          </a>
        ))}

        {emails.map((email) => (
          <a
            key={email}
            href={`mailto:${email}`}
            className="inline-flex items-center gap-1.5 max-w-full min-w-0 break-all px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-amber-200 dark:border-amber-800 text-slate-800 dark:text-slate-100 hover:border-brand-500 transition-colors font-medium"
          >
            <Mail className="w-3.5 h-3.5 text-brand-600 dark:text-brand-400 shrink-0" />
            <span className="truncate">{email}</span>
          </a>
        ))}
      </div>
    </div>
  );
};
