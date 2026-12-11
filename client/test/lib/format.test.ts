import { describe, expect, it } from 'vitest';
import { formatDateTime, formatPrice } from '../../src/lib/format';

describe('formatPrice', () => {
  it.each([
    [149900, '₹1,499'],
    [149950, '₹1,499.50'],
    [10_000_000, '₹1,00,000'], // Indian digit grouping
    [5, '₹0.05'],
  ])('shows %i paise as %s', (paise, shown) => {
    expect(formatPrice(paise)).toBe(shown);
  });

  it('shows a zero price as Free', () => {
    expect(formatPrice(0)).toBe('Free');
  });
});

describe('formatDateTime', () => {
  it('shows the instant in the given time zone, with the weekday', () => {
    const shown = formatDateTime('2030-06-01T14:00:00.000Z', 'Asia/Kolkata');

    // \s also matches the narrow no-break space some ICU versions put before "pm".
    expect(shown).toMatch(/^Sat, 1 Jun,? 2030,? 7:30\spm$/i);
  });

  it('moves to the next day when the time zone says so', () => {
    expect(formatDateTime('2030-06-01T20:00:00.000Z', 'Asia/Kolkata')).toMatch(/Sun, 2 Jun/);
  });
});
