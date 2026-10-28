import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, it, expect, vi } from 'vitest';
import { ShippingAddressForm } from '../ShippingAddressForm';
import type { ShippingAddress } from '@/types/orders';

describe('ShippingAddressForm', () => {
  const mockAddress: ShippingAddress = {
    full_name: 'John Doe',
    line1: '123 Market St',
    line2: 'Apt 4B',
    city: 'San Francisco',
    state: 'CA',
    postal_code: '94105',
    country: 'United States',
    phone: '555-0199',
  };

  it('renders all address form inputs', () => {
    render(
      <ShippingAddressForm
        address={mockAddress}
        onChange={vi.fn()}
      />
    );

    expect(screen.getByLabelText(/full name/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/address line 1/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/city/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/postal \/ zip code/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/country/i)).toBeInTheDocument();
  });

  it('calls onChange with updated field value', async () => {
    const user = userEvent.setup();
    const handleChange = vi.fn();
    render(
      <ShippingAddressForm
        address={mockAddress}
        onChange={handleChange}
      />
    );

    const nameInput = screen.getByLabelText(/full name/i);
    await user.type(nameInput, 'X');

    expect(handleChange).toHaveBeenCalled();
  });

  it('displays field validation errors when passed', () => {
    render(
      <ShippingAddressForm
        address={mockAddress}
        onChange={vi.fn()}
        errors={{ full_name: 'Full name is required', country: 'Country too short' }}
      />
    );

    expect(screen.getByText('Full name is required')).toBeInTheDocument();
    expect(screen.getByText('Country too short')).toBeInTheDocument();
  });

  it('disables all inputs when disabled is true', () => {
    render(
      <ShippingAddressForm
        address={mockAddress}
        onChange={vi.fn()}
        disabled={true}
      />
    );

    expect(screen.getByLabelText(/full name/i)).toBeDisabled();
    expect(screen.getByLabelText(/address line 1/i)).toBeDisabled();
    expect(screen.getByLabelText(/city/i)).toBeDisabled();
  });
});
