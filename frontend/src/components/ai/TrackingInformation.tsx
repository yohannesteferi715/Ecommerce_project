import React from 'react';
import { Truck, ExternalLink, Calendar, Hash, Clock } from 'lucide-react';
import type { AIOrderCardData } from '@/types/ai';

interface TrackingInformationProps {
  order: AIOrderCardData;
}

const isSafeHttpUrl = (url?: string | null): url is string => {
  if (!url) return false;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
};

export const TrackingInformation: React.FC<TrackingInformationProps> = ({ order }) => {
  const hasTrackingNumber = Boolean(order.tracking_number);
  const verifiedUrl = isSafeHttpUrl(order.tracking_url) ? order.tracking_url : null;

  return (
    <div className="mt-2.5 pt-2.5 border-t border-slate-100 dark:border-slate-800 space-y-1.5 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-slate-600 dark:text-slate-300 font-medium">
          <Truck className="w-3.5 h-3.5 text-brand-600 dark:text-brand-400 flex-shrink-0" />
          <span>
            {order.carrier_name
              ? `${order.carrier_name}`
              : order.shipping_status_display || 'Shipping status'}
          </span>
        </div>

        {verifiedUrl && (
          <a
            href={verifiedUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-brand-600 dark:text-brand-400 hover:underline font-semibold"
          >
            <span>Track Shipment</span>
            <ExternalLink className="w-3 h-3" />
          </a>
        )}
      </div>

      <div className="flex flex-wrap gap-x-4 gap-y-1 text-slate-500 dark:text-slate-400">
        {hasTrackingNumber ? (
          <span className="inline-flex items-center gap-1 min-w-0 break-all">
            <Hash className="w-3 h-3 shrink-0" />
            <span>
              Tracking: <strong className="text-slate-800 dark:text-slate-200">{order.tracking_number}</strong>
            </span>
          </span>
        ) : (
          <span className="inline-flex items-center gap-1 text-slate-500 dark:text-slate-400">
            <Clock className="w-3 h-3" />
            <span>{order.shipping_message || 'Tracking number not yet available.'}</span>
          </span>
        )}

        {order.estimated_delivery_date && (
          <span className="inline-flex items-center gap-1">
            <Calendar className="w-3 h-3" />
            <span>
              Est. Delivery:{' '}
              <strong className="text-slate-800 dark:text-slate-200">
                {new Date(order.estimated_delivery_date).toLocaleDateString()}
              </strong>
            </span>
          </span>
        )}
      </div>
    </div>
  );
};
