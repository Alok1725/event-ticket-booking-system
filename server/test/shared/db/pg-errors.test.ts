import { describe, expect, it } from 'vitest';
import { isRestrictViolation, isUniqueViolation } from '../../../src/shared/db/pg-errors.js';

function pgError(code: string, constraint: string): Error {
  return Object.assign(new Error('database error'), { code, constraint });
}

describe('isUniqueViolation', () => {
  it('is true for a unique violation (23505) on the named constraint', () => {
    expect(isUniqueViolation(pgError('23505', 'users_email_key'), 'users_email_key')).toBe(true);
  });

  it('is false for a unique violation on a different constraint', () => {
    expect(isUniqueViolation(pgError('23505', 'events_code_key'), 'users_email_key')).toBe(false);
  });

  it('is false for a different error code on the same constraint', () => {
    expect(isUniqueViolation(pgError('23514', 'users_email_key'), 'users_email_key')).toBe(false);
  });

  it.each([
    ['a plain Error', new Error('boom')],
    ['a non-Error value', { code: '23505', constraint: 'users_email_key' }],
    ['undefined', undefined],
  ])('is false for %s', (_case, value) => {
    expect(isUniqueViolation(value, 'users_email_key')).toBe(false);
  });
});

describe('isRestrictViolation', () => {
  it('is true for a restrict violation (23001) on the named foreign key', () => {
    expect(
      isRestrictViolation(pgError('23001', 'bookings_event_id_fkey'), 'bookings_event_id_fkey'),
    ).toBe(true);
  });

  it('is false for a unique violation on the same name', () => {
    expect(
      isRestrictViolation(pgError('23505', 'bookings_event_id_fkey'), 'bookings_event_id_fkey'),
    ).toBe(false);
  });
});
