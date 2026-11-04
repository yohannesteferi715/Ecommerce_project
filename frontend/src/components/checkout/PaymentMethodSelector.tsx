import React from 'react';
import { CreditCard, Smartphone, Banknote, ShieldCheck, Check } from 'lucide-react';
import { Card, CardBody, CardHeader } from '@/components/ui/Card';

interface PaymentMethodSelectorProps {
  selectedMethod: 'chapa' | 'cod';
  onSelect: (method: 'chapa' | 'cod') => void;
  disabled?: boolean;
}

export const PaymentMethodSelector: React.FC<PaymentMethodSelectorProps> = ({
  selectedMethod,
  onSelect,
  disabled = false,
}) => {
  return (
    <Card className="border-gray-200 shadow-sm">
      <CardHeader className="flex items-center justify-between py-4 border-b border-gray-100">
        <div className="flex items-center gap-2">
          <CreditCard className="w-5 h-5 text-brand-600" />
          <h2 className="text-base font-bold text-gray-900">Payment Method</h2>
        </div>
        <div className="flex items-center gap-1 text-xs text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-full font-medium">
          <ShieldCheck className="w-3.5 h-3.5" />
          <span>256-bit Encrypted</span>
        </div>
      </CardHeader>
      <CardBody className="p-4 sm:p-6 space-y-3">
        {/* Chapa Option */}
        <label
          htmlFor="payment-method-chapa"
          className={`relative flex flex-col p-4 rounded-xl border-2 cursor-pointer transition-all ${
            selectedMethod === 'chapa'
              ? 'border-brand-600 bg-brand-50/20 shadow-sm'
              : 'border-gray-200 hover:border-gray-300 bg-white'
          } ${disabled ? 'opacity-60 cursor-not-allowed' : ''}`}
        >
          <div className="flex items-start justify-between">
            <div className="flex items-center gap-3">
              <input
                id="payment-method-chapa"
                type="radio"
                name="paymentMethod"
                value="chapa"
                checked={selectedMethod === 'chapa'}
                onChange={() => !disabled && onSelect('chapa')}
                disabled={disabled}
                className="w-4 h-4 text-brand-600 border-gray-300 focus:ring-brand-500"
              />
              <div>
                <span className="font-semibold text-gray-900 text-sm flex items-center gap-2">
                  Chapa Gateway (Online Payment)
                  <span className="text-[10px] font-bold uppercase tracking-wider bg-purple-100 text-purple-700 px-2 py-0.5 rounded-full">
                    Recommended
                  </span>
                </span>
                <p className="text-xs text-gray-500 mt-0.5">
                  Instant verification via Telebirr, CBE Birr, Awash Birr, and Visa / Mastercard.
                </p>
              </div>
            </div>
            {selectedMethod === 'chapa' && (
              <div className="w-5 h-5 rounded-full bg-brand-600 text-white flex items-center justify-center shrink-0">
                <Check className="w-3 h-3 stroke-[3]" />
              </div>
            )}
          </div>

          {/* Payment Badges */}
          <div className="mt-3 pt-3 border-t border-gray-100 flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-blue-50 text-blue-700 text-xs font-medium border border-blue-100">
              <Smartphone className="w-3.5 h-3.5 text-blue-600" />
              Telebirr
            </span>
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-purple-50 text-purple-700 text-xs font-medium border border-purple-100">
              <Smartphone className="w-3.5 h-3.5 text-purple-600" />
              CBE Birr
            </span>
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-amber-50 text-amber-700 text-xs font-medium border border-amber-100">
              <Smartphone className="w-3.5 h-3.5 text-amber-600" />
              Awash Birr
            </span>
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-gray-100 text-gray-700 text-xs font-medium border border-gray-200">
              <CreditCard className="w-3.5 h-3.5 text-gray-600" />
              Debit & Credit Cards
            </span>
          </div>

          {/* Test Mode Simulation Notice */}
          <div className="mt-3 p-3 bg-amber-50/70 border border-amber-200 rounded-lg text-xs text-amber-900 space-y-1.5">
            <div className="font-semibold flex items-center gap-1.5 text-amber-800">
              <span className="w-2 h-2 rounded-full bg-amber-500 animate-pulse"></span>
              <span>Chapa Test Mode Simulation Guide:</span>
            </div>
            <ul className="list-disc list-inside space-y-1 text-amber-800 text-[11px]">
              <li>
                <strong>Telebirr / CBE Birr</strong>: Use test phone <code className="bg-amber-100 px-1 py-0.5 rounded font-mono font-bold text-amber-900">0900123456</code> (OTP: <code className="bg-amber-100 px-1 py-0.5 rounded font-mono font-bold text-amber-900">12345</code>)
              </li>
              <li>
                <strong>Card Payments</strong>: Use card <code className="bg-amber-100 px-1 py-0.5 rounded font-mono font-bold text-amber-900">4242 4242 4242 4242</code> (Exp: <code className="bg-amber-100 px-1 py-0.5 rounded font-mono font-bold text-amber-900">12/28</code>, CVV: <code className="bg-amber-100 px-1 py-0.5 rounded font-mono font-bold text-amber-900">123</code>)
              </li>
            </ul>
            <p className="text-[10px] text-amber-700 italic">
              * In Test Mode, entering a personal phone number simulates a decline because no real banks are contacted.
            </p>
          </div>
        </label>

        {/* Cash on Delivery Option */}
        <label
          htmlFor="payment-method-cod"
          className={`relative flex flex-col p-4 rounded-xl border-2 cursor-pointer transition-all ${
            selectedMethod === 'cod'
              ? 'border-brand-600 bg-brand-50/20 shadow-sm'
              : 'border-gray-200 hover:border-gray-300 bg-white'
          } ${disabled ? 'opacity-60 cursor-not-allowed' : ''}`}
        >
          <div className="flex items-start justify-between">
            <div className="flex items-center gap-3">
              <input
                id="payment-method-cod"
                type="radio"
                name="paymentMethod"
                value="cod"
                checked={selectedMethod === 'cod'}
                onChange={() => !disabled && onSelect('cod')}
                disabled={disabled}
                className="w-4 h-4 text-brand-600 border-gray-300 focus:ring-brand-500"
              />
              <div>
                <span className="font-semibold text-gray-900 text-sm flex items-center gap-2">
                  <Banknote className="w-4 h-4 text-gray-600" />
                  Cash on Delivery
                </span>
                <p className="text-xs text-gray-500 mt-0.5">
                  Pay with cash or mobile money transfer when your items are delivered to your door.
                </p>
              </div>
            </div>
            {selectedMethod === 'cod' && (
              <div className="w-5 h-5 rounded-full bg-brand-600 text-white flex items-center justify-center shrink-0">
                <Check className="w-3 h-3 stroke-[3]" />
              </div>
            )}
          </div>
        </label>
      </CardBody>
    </Card>
  );
};
