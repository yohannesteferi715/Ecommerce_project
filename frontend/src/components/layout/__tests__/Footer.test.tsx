import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, it, expect } from 'vitest';
import { Footer } from '../Footer';
import { renderWithProviders } from '@/test/utils';

describe('Footer Component', () => {
  it('renders store branding, description, and Ethiopian country indicator', () => {
    renderWithProviders(<Footer />);

    // Brand name & description
    expect(screen.getByText(/Ethiopia's premier online marketplace/i)).toBeInTheDocument();
    expect(screen.getByText('ET')).toBeInTheDocument();
    expect(screen.getByText(/Bole Subcity, Addis Ababa, Ethiopia/i)).toBeInTheDocument();
  });

  it('renders all required navigation sections and links', () => {
    renderWithProviders(<Footer />);

    // Section 1: Shop Navigation
    expect(screen.getByText('Shop Navigation')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /all products/i })).toHaveAttribute('href', '/products');
    expect(screen.getByRole('link', { name: /categories/i })).toHaveAttribute('href', '/products');
    expect(screen.getByRole('link', { name: /new arrivals/i })).toHaveAttribute('href', '/products?ordering=-created_at');
    expect(screen.getByRole('link', { name: /best sellers/i })).toHaveAttribute('href', '/products?ordering=-sales_count');

    // Section 2: Contact and Customer Support
    expect(screen.getByText('Contact & Support')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /contact us/i })).toHaveAttribute('href', '/contact');
    expect(screen.getByRole('link', { name: /customer support/i })).toHaveAttribute('href', '/support');
    expect(screen.getByRole('link', { name: /faqs/i })).toHaveAttribute('href', '/faq');
    expect(screen.getByRole('link', { name: /order tracking/i })).toHaveAttribute('href', '/orders');

    // Section 3: Shipping and Returns
    expect(screen.getByText('Shipping & Returns')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /shipping policy/i })).toHaveAttribute('href', '/shipping');
    expect(screen.getByRole('link', { name: /returns and refunds/i })).toHaveAttribute('href', '/returns');

    // Section 4: Legal Information
    expect(screen.getByText('Legal Information')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /privacy policy/i })).toHaveAttribute('href', '/privacy');
    expect(screen.getByRole('link', { name: /terms and conditions/i })).toHaveAttribute('href', '/terms');
  });

  it('renders copyright with store name and 2026', () => {
    renderWithProviders(<Footer />);

    expect(screen.getByText(/© 2026.*All rights reserved/i)).toBeInTheDocument();
  });

  it('renders payment method badges and security indicators', () => {
    renderWithProviders(<Footer />);

    expect(screen.getByText('Telebirr')).toBeInTheDocument();
    expect(screen.getByText('CBE Birr')).toBeInTheDocument();
    expect(screen.getByText('Chapa')).toBeInTheDocument();
    expect(screen.getByText('Cards (Visa/MC)')).toBeInTheDocument();
    expect(screen.getByText('Cash on Delivery')).toBeInTheDocument();
    expect(screen.getByText(/256-Bit SSL Encrypted/i)).toBeInTheDocument();
  });

  it('supports accordion toggle on section header buttons', async () => {
    renderWithProviders(<Footer />);
    const user = userEvent.setup();

    const shopButton = screen.getByRole('button', { name: /shop navigation/i });
    expect(shopButton).toHaveAttribute('aria-expanded', 'false');

    await user.click(shopButton);
    expect(shopButton).toHaveAttribute('aria-expanded', 'true');

    await user.click(shopButton);
    expect(shopButton).toHaveAttribute('aria-expanded', 'false');
  });
});
