import { describe, expect, it } from 'vitest';
import {
  fromLocalInput,
  paiseToRupees,
  rupeesToPaise,
  toLocalInput,
} from '../../src/lib/form-values';

// vite.config pins TZ to Asia/Kolkata (UTC+05:30) for every test.

describe('rupeesToPaise', () => {
  it.each([
    ['1499', 149900],
    ['1499.5', 149950],
    ['1499.50', 149950],
    ['0', 0],
    ['0.29', 29],
    [' 12 ', 1200],
  ])('reads %j as %i paise', (text, paise) => {
    expect(rupeesToPaise(text)).toBe(paise);
  });

  it.each(['', '  ', 'abc', '-5', '1.234', '1e3', '12.', '.5', '0x10'])('rejects %j', (text) => {
    expect(rupeesToPaise(text)).toBeNull();
  });
});

describe('paiseToRupees', () => {
  it.each([
    [149900, '1499'],
    [149950, '1499.50'],
    [5, '0.05'],
    [0, '0'],
  ])('shows %i paise as %j', (paise, text) => {
    expect(paiseToRupees(paise)).toBe(text);
  });
});

describe('local date-time inputs', () => {
  it('shows an instant as the local wall-clock time a datetime-local box expects', () => {
    expect(toLocalInput('2030-06-01T14:00:00.000Z')).toBe('2030-06-01T19:30');
  });

  it('pads single-digit parts', () => {
    expect(toLocalInput('2030-01-04T21:35:00.000Z')).toBe('2030-01-05T03:05');
  });

  it('reads the box back as an exact instant', () => {
    expect(fromLocalInput('2030-06-01T19:30')).toBe('2030-06-01T14:00:00.000Z');
  });

  it.each(['', 'nonsense'])('gives null for %j', (value) => {
    expect(fromLocalInput(value)).toBeNull();
  });
});
