import React from 'react';
import { ShoppingBag, ShieldCheck, Truck, RefreshCw } from 'lucide-react';

export const Footer: React.FC = () => {
  return (
    <footer className="bg-white border-t border-gray-200 mt-auto">
      {/* Service Highlights */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 border-b border-gray-100">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 text-center md:text-left">
          <div className="flex items-center justify-center md:justify-start gap-3">
            <div className="p-2.5 rounded-lg bg-brand-50 text-brand-600">
              <Truck className="w-5 h-5" />
            </div>
            <div>
              <h4 className="text-sm font-semibold text-gray-900">
                Fast & Reliable Delivery
              </h4>
              <p className="text-xs text-gray-500">
                Direct to your door with real-time tracking
              </p>
            </div>
          </div>
          <div className="flex items-center justify-center md:justify-start gap-3">
            <div className="p-2.5 rounded-lg bg-green-50 text-green-600">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h4 className="text-sm font-semibold text-gray-900">
                Secure & Verified
              </h4>
              <p className="text-xs text-gray-500">
                Server-validated checkout and authenticated accounts
              </p>
            </div>
          </div>
          <div className="flex items-center justify-center md:justify-start gap-3">
            <div className="p-2.5 rounded-lg bg-amber-50 text-amber-600">
              <RefreshCw className="w-5 h-5" />
            </div>
            <div>
              <h4 className="text-sm font-semibold text-gray-900">
                Hassle-Free Returns
              </h4>
              <p className="text-xs text-gray-500">
                Easy order cancellations and customer support
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Main Footer Copyright */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
        <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <div className="w-6 h-6 rounded bg-brand-600 text-white flex items-center justify-center">
              <ShoppingBag className="w-3.5 h-3.5" />
            </div>
            <span className="font-semibold text-sm text-gray-900">ShopHub</span>
            <span className="text-xs text-gray-400">| E-Commerce Frontend</span>
          </div>

          <p className="text-xs text-gray-500 text-center sm:text-right">
            &copy; {new Date().getFullYear()} ShopHub Inc. Connected to Django REST Framework backend.
          </p>
        </div>
      </div>
    </footer>
  );
};
