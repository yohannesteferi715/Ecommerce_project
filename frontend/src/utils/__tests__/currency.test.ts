import { describe, expect, it } from 'vitest';
import {
  DEFAULT_CURRENCY,
  formatCurrency,
  formatPriceRange,
  normalizeCurrencyCode,
} from '../currency';

describe('currency utilities', () => {
  it('defaults and normalizes legacy USD codes to ETB', () => {
    expect(DEFAULT_CURRENCY).toBe('ETB');
    expect(normalizeCurrencyCode(undefined)).toBe('ETB');
    expect(normalizeCurrencyCode('')).toBe('ETB');
    expect(normalizeCurrencyCode('USD')).toBe('ETB');
    expect(normalizeCurrencyCode(' usd ')).toBe('ETB');
    expect(normalizeCurrencyCode('ETB')).toBe('ETB');
  });

  it('formats standard, formatted, negative, and fallback values in ETB', () => {
    expect(formatCurrency(1250)).toBe('ETB 1,250.00');
    expect(formatCurrency('49.99', 'USD')).toBe('ETB 49.99');
    expect(formatCurrency(-50.5)).toBe('-ETB 50.50');
    expect(formatCurrency(null)).toBe('');
    expect(formatCurrency(0)).toBe('ETB 0.00');
    expect(formatCurrency(undefined, 'ETB', { fallback: 'N/A' })).toBe('N/A');
  });

  it('formats price ranges cleanly in ETB', () => {
    expect(formatPriceRange(79.99, 119.99)).toBe('ETB 79.99 – ETB 119.99');
    expect(formatPriceRange('49.99', '49.99')).toBe('ETB 49.99');
  });
});
