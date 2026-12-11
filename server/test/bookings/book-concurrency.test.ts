import type pg from 'pg';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { buildTestApp } from '../setup/app.js';
import { createTestPool, resetDatabase } from '../setup/database.js';
import { insertEvent, type InsertedEvent } from '../setup/events.js';
import { createUser, type TestUser } from '../setup/users.js';

// Real parallel requests against the real database: no mocks, no sleeps.
describe('booking when seats run out', () => {
  let pool: pg.Pool;
  beforeAll(() => {
    pool = createTestPool();
  });
  afterAll(async () => {
    await pool.end();
  });
  beforeEach(async () => {
    await resetDatabase(pool);
  });

  async function eventWithSeats(seatsAvailable: number): Promise<InsertedEvent> {
    return insertEvent(pool, { code: 'LAST', startsAt: '2030-06-01T10:00:00Z', seatsAvailable });
  }

  async function usersAndApp(count: number) {
    const users: TestUser[] = [];
    for (let i = 0; i < count; i++) {
      users.push(await createUser(pool));
    }
    return { users, app: buildTestApp(pool) };
  }

  async function bookingState(eventId: string) {
    const seats = await pool.query<{ seats: number }>(
      'SELECT seats_available AS seats FROM events WHERE id = $1',
      [eventId],
    );
    const booked = await pool.query<{ tickets: string | null }>(
      'SELECT sum(tickets) AS tickets FROM bookings WHERE event_id = $1',
      [eventId],
    );
    return { seatsLeft: seats.rows[0]?.seats, ticketsBooked: Number(booked.rows[0]?.tickets ?? 0) };
  }

  it('never oversells: of 10 parallel requests for the last 5 seats, exactly 5 succeed', async () => {
    const event = await eventWithSeats(5);
    const { users, app } = await usersAndApp(10);

    const responses = await Promise.all(
      users.map((user) =>
        request(app)
          .post(`/api/events/${event.id}/book`)
          .set('Authorization', user.bearer)
          .send({ tickets: 1 }),
      ),
    );

    const statuses = responses.map((response) => response.status).sort();
    expect(statuses).toEqual([201, 201, 201, 201, 201, 409, 409, 409, 409, 409]);
    for (const response of responses.filter((r) => r.status === 409)) {
      expect(response.body.error.code).toBe('INSUFFICIENT_SEATS');
    }
    expect(await bookingState(event.id)).toEqual({ seatsLeft: 0, ticketsBooked: 5 });
  });

  it('loses no update: 20 parallel bookings that all fit leave exactly the right seats', async () => {
    const event = await eventWithSeats(50);
    const { users, app } = await usersAndApp(20);

    const responses = await Promise.all(
      users.map(
        (user, i) =>
          request(app)
            .post(`/api/events/${event.id}/book`)
            .set('Authorization', user.bearer)
            .send({ tickets: (i % 2) + 1 }), // 10 x 1 ticket + 10 x 2 tickets = 30
      ),
    );

    expect(responses.every((response) => response.status === 201)).toBe(true);
    expect(await bookingState(event.id)).toEqual({ seatsLeft: 20, ticketsBooked: 30 });
  });

  it('responds 409 INSUFFICIENT_SEATS when asking for more tickets than are left, taking none', async () => {
    const event = await eventWithSeats(2);
    const [user] = (await usersAndApp(1)).users;

    const response = await request(buildTestApp(pool))
      .post(`/api/events/${event.id}/book`)
      .set('Authorization', user?.bearer ?? '')
      .send({ tickets: 3 });

    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe('INSUFFICIENT_SEATS');
    expect(await bookingState(event.id)).toEqual({ seatsLeft: 2, ticketsBooked: 0 });
  });
});
