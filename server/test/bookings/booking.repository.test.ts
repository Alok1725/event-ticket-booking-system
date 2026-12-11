import { randomUUID } from 'node:crypto';
import type pg from 'pg';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { PgBookingRepository } from '../../src/bookings/booking.repository.js';
import { createTestPool, resetDatabase } from '../setup/database.js';
import { insertEvent, type InsertedEvent } from '../setup/events.js';

describe('PgBookingRepository', () => {
  let pool: pg.Pool;
  let repository: PgBookingRepository;
  let event: InsertedEvent;
  beforeAll(() => {
    pool = createTestPool();
    repository = new PgBookingRepository(pool);
  });
  afterAll(async () => {
    await pool.end();
  });
  beforeEach(async () => {
    await resetDatabase(pool);
    event = await insertEvent(pool, {
      code: 'ROCK',
      startsAt: '2030-06-01T10:00:00Z',
      seatsAvailable: 10,
    });
  });

  it('takes no seats when the booking itself cannot be recorded', async () => {
    // A user id with no user row makes the booking INSERT fail its foreign
    // key, after the seats UPDATE has already run.
    const booking = { userId: randomUUID(), eventId: event.id, tickets: 3 };

    await expect(repository.book(booking, new Date('2030-01-01T00:00:00Z'))).rejects.toMatchObject({
      code: '23503',
    });

    const { rows } = await pool.query<{ seats: number }>(
      'SELECT seats_available AS seats FROM events WHERE id = $1',
      [event.id],
    );
    expect(rows[0]?.seats).toBe(10);
  });
});
