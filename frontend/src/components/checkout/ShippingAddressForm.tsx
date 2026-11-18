import React from 'react';
import type { ShippingAddress } from '@/types/orders';
import { Input } from '@/components/ui/Input';
import { Card, CardBody, CardHeader } from '@/components/ui/Card';
import { MapPin } from 'lucide-react';

interface ShippingAddressFormProps {
  address: ShippingAddress;
  onChange: (updated: ShippingAddress) => void;
  errors?: { [K in keyof ShippingAddress]?: string };
  disabled?: boolean;
}

export const ShippingAddressForm: React.FC<ShippingAddressFormProps> = ({
  address,
  onChange,
  errors = {},
  disabled = false,
}) => {
  const handleFieldChange = (field: keyof ShippingAddress, val: string) => {
    onChange({
      ...address,
      [field]: val,
    });
  };

  return (
    <Card>
      <CardHeader className="flex items-center gap-2">
        <MapPin className="w-5 h-5 text-brand-600" />
        <h3 className="font-bold text-gray-900 dark:text-slate-100 text-base">Shipping Address</h3>
      </CardHeader>

      <CardBody className="space-y-4">
        {/* Full Name */}
        <Input
          label="Full Name"
          id="shipping_full_name"
          name="full_name"
          required
          placeholder="Recipient's name"
          value={address.full_name}
          onChange={(e) => handleFieldChange('full_name', e.target.value)}
          error={errors.full_name}
          disabled={disabled}
          autoComplete="shipping name"
        />

        {/* Address Line 1 */}
        <Input
          label="Address Line 1"
          id="shipping_line1"
          name="line1"
          required
          placeholder="Street address or P.O. Box"
          value={address.line1}
          onChange={(e) => handleFieldChange('line1', e.target.value)}
          error={errors.line1}
          disabled={disabled}
          autoComplete="shipping address-line1"
        />

        {/* Address Line 2 */}
        <Input
          label="Address Line 2 (Optional)"
          id="shipping_line2"
          name="line2"
          placeholder="Apartment, suite, unit, building, floor, etc."
          value={address.line2 || ''}
          onChange={(e) => handleFieldChange('line2', e.target.value)}
          error={errors.line2}
          disabled={disabled}
          autoComplete="shipping address-line2"
        />

        {/* City and State */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Input
            label="City"
            id="shipping_city"
            name="city"
            required
            placeholder="City"
            value={address.city}
            onChange={(e) => handleFieldChange('city', e.target.value)}
            error={errors.city}
            disabled={disabled}
            autoComplete="shipping address-level2"
          />

          <Input
            label="State / Province"
            id="shipping_state"
            name="state"
            placeholder="State / Region"
            value={address.state || ''}
            onChange={(e) => handleFieldChange('state', e.target.value)}
            error={errors.state}
            disabled={disabled}
            autoComplete="shipping address-level1"
          />
        </div>

        {/* Postal Code and Country */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Input
            label="Postal / ZIP Code"
            id="shipping_postal_code"
            name="postal_code"
            required
            placeholder="Postal code"
            value={address.postal_code}
            onChange={(e) => handleFieldChange('postal_code', e.target.value)}
            error={errors.postal_code}
            disabled={disabled}
            autoComplete="shipping postal-code"
          />

          <Input
            label="Country"
            id="shipping_country"
            name="country"
            required
            placeholder="e.g. United States or US"
            value={address.country}
            onChange={(e) => handleFieldChange('country', e.target.value)}
            error={errors.country}
            disabled={disabled}
            autoComplete="shipping country-name"
          />
        </div>

        {/* Phone */}
        <Input
          label="Phone Number"
          id="shipping_phone"
          name="phone"
          type="tel"
          required
          placeholder="e.g. 0911223344 or +251911223344"
          value={address.phone || ''}
          onChange={(e) => handleFieldChange('phone', e.target.value)}
          error={errors.phone}
          disabled={disabled}
          autoComplete="shipping tel"
          helperText="Required for delivery updates and payment verification"
        />
      </CardBody>
    </Card>
  );
};
