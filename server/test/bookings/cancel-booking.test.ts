import { randomUUID } from 'node:crypto';
import type pg from 'pg';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { buildTestApp } from '../setup/app.js';
import { TEST_NOW, TestClock } from '../setup/clock.js';
import { createTestPool, resetDatabase } from '../setup/database.js';
import { insertEvent, type InsertedEvent } from '../setup/events.js';
import { createUser, type TestUser } from '../setup/users.js';

// Bookings are made at TEST_NOW (2030-01-01); the event starts on 2030-06-01.
describe('POST /api/bookings/:id/cancel', () => {
  let pool: pg.Pool;
  let clock: TestClock;
  let user: TestUser;
  let event: InsertedEvent;
  beforeAll(() => {
    pool = createTestPool();
  });
  afterAll(async () => {
    await pool.end();
  });
  beforeEach(async () => {
    await resetDatabase(pool);
    clock = new TestClock(new Date(TEST_NOW));
    user = await createUser(pool, 'user');
    event = await insertEvent(pool, {
      code: 'ROCK',
      startsAt: '2030-06-01T10:00:00Z',
      pricePaise: 50000,
      seatsAvailable: 10,
    });
  });

  async function bookTickets(tickets: number, by: TestUser = user): Promise<string> {
    const response = await request(buildTestApp(pool, clock))
      .post(`/api/events/${event.id}/book`)
      .set('Authorization', by.bearer)
      .send({ tickets });
    expect(response.status).toBe(201);
    return response.body.booking.id;
  }

  function cancel(bookingId: string, by: TestUser = user) {
    return request(buildTestApp(pool, clock))
      .post(`/api/bookings/${bookingId}/cancel`)
      .set('Authorization', by.bearer);
  }

  async function seatsLeft(): Promise<number | undefined> {
    const { rows } = await pool.query<{ seats: number }>(
      'SELECT seats_available AS seats FROM events WHERE id = $1',
      [event.id],
    );
    return rows[0]?.seats;
  }

  it('cancels the booking: 200 with status cancelled and the time it was cancelled', async () => {
    const bookingId = await bookTickets(3);
    clock.set('2030-01-02T00:00:00Z');

    const response = await cancel(bookingId);

    expect(response.status).toBe(200);
    expect(response.body.booking).toEqual({
      id: bookingId,
      eventId: event.id,
      tickets: 3,
      totalPaise: 150000,
      status: 'cancelled',
      bookedAt: '2030-01-01T00:00:00.000Z',
      cancelledAt: '2030-01-02T00:00:00.000Z',
    });
  });

  it('gives the cancelled tickets back to the event', async () => {
    const bookingId = await bookTickets(3);
    expect(await seatsLeft()).toBe(7);

    await cancel(bookingId);

    expect(await seatsLeft()).toBe(10);
  });

  it.each(['user', 'admin'] as const)(
    'responds 403 NOT_BOOKING_OWNER when another %s tries to cancel, and keeps the booking',
    async (role) => {
      const bookingId = await bookTickets(3);
      const someoneElse = await createUser(pool, role);

      const response = await cancel(bookingId, someoneElse);

      expect(response.status).toBe(403);
      expect(response.body.error.code).toBe('NOT_BOOKING_OWNER');
      expect(await seatsLeft()).toBe(7);
      const { rows } = await pool.query('SELECT status FROM bookings WHERE id = $1', [bookingId]);
      expect(rows[0].status).toBe('confirmed');
    },
  );

  it('responds 409 BOOKING_ALREADY_CANCELLED to a second cancel, giving seats back only once', async () => {
    const bookingId = await bookTickets(3);
    await cancel(bookingId);

    const response = await cancel(bookingId);

    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe('BOOKING_ALREADY_CANCELLED');
    expect(await seatsLeft()).toBe(10);
  });

  it('gives seats back only once when the same booking is cancelled twice in parallel', async () => {
    const bookingId = await bookTickets(3);

    const responses = await Promise.all([cancel(bookingId), cancel(bookingId)]);

    expect(responses.map((response) => response.status).sort()).toEqual([200, 409]);
    expect(responses.find((response) => response.status === 409)?.body.error.code).toBe(
      'BOOKING_ALREADY_CANCELLED',
    );
    expect(await seatsLeft()).toBe(10);
  });

  it.each([
    ['exactly when the event starts', '2030-06-01T10:00:00Z'],
    ['after the event has started', '2030-06-01T12:00:00Z'],
  ])('responds 409 EVENT_STARTED when cancelling %s, keeping the booking', async (_case, now) => {
    const bookingId = await bookTickets(3);
    clock.set(now);

    const response = await cancel(bookingId);

    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe('EVENT_STARTED');
    expect(await seatsLeft()).toBe(7);
    const { rows } = await pool.query('SELECT status FROM bookings WHERE id = $1', [bookingId]);
    expect(rows[0].status).toBe('confirmed');
  });

  it('still says BOOKING_ALREADY_CANCELLED once the event has started', async () => {
    const bookingId = await bookTickets(3);
    await cancel(bookingId);
    clock.set('2030-06-01T12:00:00Z');

    const response = await cancel(bookingId);

    expect(response.body.error.code).toBe('BOOKING_ALREADY_CANCELLED');
  });

  it('responds 404 BOOKING_NOT_FOUND for a booking that does not exist', async () => {
    const response = await cancel(randomUUID());

    expect(response.status).toBe(404);
    expect(response.body.error.code).toBe('BOOKING_NOT_FOUND');
  });

  it('responds 400 VALIDATION_ERROR for an id that is not a uuid', async () => {
    const response = await cancel('not-a-uuid');

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('responds 401 without a token and keeps the booking', async () => {
    const bookingId = await bookTickets(3);

    const response = await request(buildTestApp(pool, clock)).post(
      `/api/bookings/${bookingId}/cancel`,
    );

    expect(response.status).toBe(401);
    expect(await seatsLeft()).toBe(7);
  });
});
