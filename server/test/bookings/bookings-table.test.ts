import { randomUUID } from 'node:crypto';
import type pg from 'pg';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createTestPool, resetDatabase } from '../setup/database.js';
import { insertEvent } from '../setup/events.js';
import { createUser } from '../setup/users.js';

// Database-level guarantees, tested directly against SQL so they hold even
// if application code has a bug.
describe('bookings table', () => {
  let pool: pg.Pool;
  let userId: string;
  let eventId: string;
  beforeAll(() => {
    pool = createTestPool();
  });
  afterAll(async () => {
    await pool.end();
  });
  beforeEach(async () => {
    await resetDatabase(pool);
    userId = (await createUser(pool)).id;
    eventId = (await insertEvent(pool, { code: 'ROCK', startsAt: '2030-06-01T10:00:00Z' })).id;
  });

  interface BookingRow {
    user_id: string;
    event_id: string;
    tickets: number;
    total_paise: number | string;
    status?: string;
    cancelled_at?: string | null;
  }

  async function insertBooking(overrides: Partial<BookingRow> = {}) {
    const booking: BookingRow = {
      user_id: userId,
      event_id: eventId,
      tickets: 2,
      total_paise: 100000,
      ...overrides,
    };
    const columns = Object.keys(booking);
    const { rows } = await pool.query(
      `INSERT INTO bookings (${columns.join(', ')})
       VALUES (${columns.map((_, i) => `$${String(i + 1)}`).join(', ')})
       RETURNING *`,
      Object.values(booking),
    );
    return rows[0];
  }

  it('defaults to a confirmed booking with a uuid id and the time it was made', async () => {
    const booking = await insertBooking();

    expect(booking.id).toMatch(/^[0-9a-f-]{36}$/);
    expect(booking.status).toBe('confirmed');
    expect(booking.booked_at).toBeInstanceOf(Date);
    expect(booking.cancelled_at).toBeNull();
  });

  it('holds totals beyond the 32-bit integer range (100,000 tickets at the top price)', async () => {
    const booking = await insertBooking({ tickets: 100_000, total_paise: '10000000000000' });

    // pg returns bigint as text so no precision is ever lost silently.
    expect(booking.total_paise).toBe('10000000000000');
  });

  it.each([
    ['zero tickets', { tickets: 0 }],
    ['a negative total', { total_paise: -1 }],
    ['an unknown status', { status: 'pending' }],
    ['a cancelled booking without a cancellation time', { status: 'cancelled' }],
    ['a confirmed booking with a cancellation time', { cancelled_at: '2030-01-01T00:00:00Z' }],
  ])('rejects %s', async (_case, overrides) => {
    await expect(insertBooking(overrides)).rejects.toMatchObject({ code: '23514' });
  });

  it('accepts a cancelled booking that has a cancellation time', async () => {
    const booking = await insertBooking({
      status: 'cancelled',
      cancelled_at: '2030-01-01T00:00:00Z',
    });

    expect(booking.status).toBe('cancelled');
  });

  it.each([
    ['a user', { user_id: randomUUID() }],
    ['an event', { event_id: randomUUID() }],
  ])('rejects a booking for %s that does not exist', async (_case, overrides) => {
    await expect(insertBooking(overrides)).rejects.toMatchObject({ code: '23503' });
  });

  it('refuses to delete an event that has a booking, even a cancelled one', async () => {
    await insertBooking({ status: 'cancelled', cancelled_at: '2030-01-01T00:00:00Z' });

    await expect(pool.query('DELETE FROM events WHERE id = $1', [eventId])).rejects.toMatchObject({
      code: '23001', // restrict_violation, raised by ON DELETE RESTRICT
      constraint: 'bookings_event_id_fkey',
    });
  });
});
