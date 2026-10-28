import { render, screen } from '@testing-library/react';
import { describe, it, expect } from 'vitest';
import { Alert } from '../Alert';

describe('Alert component', () => {
  it('renders title and message', () => {
    render(<Alert title="Warning Title">This is a warning message.</Alert>);
    expect(screen.getByRole('alert')).toBeInTheDocument();
    expect(screen.getByText('Warning Title')).toBeInTheDocument();
    expect(screen.getByText('This is a warning message.')).toBeInTheDocument();
  });

  it('renders different alert types', () => {
    const { rerender } = render(<Alert type="error">Error occurred</Alert>);
    expect(screen.getByRole('alert').className).toContain('bg-red-50');

    rerender(<Alert type="success">Success achieved</Alert>);
    expect(screen.getByRole('alert').className).toContain('bg-green-50');
  });
});
