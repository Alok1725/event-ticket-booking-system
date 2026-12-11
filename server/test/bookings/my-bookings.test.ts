import type pg from 'pg';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { buildTestApp } from '../setup/app.js';
import { TEST_NOW, TestClock } from '../setup/clock.js';
import { createTestPool, resetDatabase } from '../setup/database.js';
import { insertEvent, type InsertedEvent } from '../setup/events.js';
import { createUser, type TestUser } from '../setup/users.js';

describe('GET /api/bookings/me', () => {
  let pool: pg.Pool;
  let clock: TestClock;
  let user: TestUser;
  let rock: InsertedEvent;
  let jazz: InsertedEvent;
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
    rock = await insertEvent(pool, {
      code: 'ROCK',
      name: 'Rock Night',
      venue: 'Arena, Mumbai',
      category: 'concert',
      startsAt: '2030-06-01T10:00:00Z',
      pricePaise: 50000,
    });
    jazz = await insertEvent(pool, {
      code: 'JAZZ',
      name: 'Jazz Evening',
      venue: 'Blue Frog, Pune',
      category: 'concert',
      startsAt: '2030-03-01T10:00:00Z',
      pricePaise: 80000,
    });
  });

  async function bookAt(at: string, event: InsertedEvent, tickets: number, by = user) {
    clock.set(at);
    const response = await request(buildTestApp(pool, clock))
      .post(`/api/events/${event.id}/book`)
      .set('Authorization', by.bearer)
      .send({ tickets });
    expect(response.status).toBe(201);
    return response.body.booking.id as string;
  }

  async function myBookings(at: string, by = user) {
    clock.set(at);
    const response = await request(buildTestApp(pool, clock))
      .get('/api/bookings/me')
      .set('Authorization', by.bearer);
    expect(response.status).toBe(200);
    return response.body.bookings;
  }

  it('lists only my bookings, newest first, each with its event and whether I can cancel it', async () => {
    const first = await bookAt('2030-01-01T00:00:00Z', rock, 2);
    const second = await bookAt('2030-01-02T00:00:00Z', jazz, 1);
    const third = await bookAt('2030-01-03T00:00:00Z', rock, 1);
    clock.set('2030-01-04T00:00:00Z');
    await request(buildTestApp(pool, clock))
      .post(`/api/bookings/${third}/cancel`)
      .set('Authorization', user.bearer);
    await bookAt('2030-01-04T12:00:00Z', rock, 1, await createUser(pool)); // someone else's

    const rockSummary = {
      id: rock.id,
      code: 'ROCK',
      name: 'Rock Night',
      venue: 'Arena, Mumbai',
      category: 'concert',
      startsAt: '2030-06-01T10:00:00.000Z',
    };
    expect(await myBookings('2030-01-05T00:00:00Z')).toEqual([
      {
        id: third,
        eventId: rock.id,
        tickets: 1,
        totalPaise: 50000,
        status: 'cancelled',
        bookedAt: '2030-01-03T00:00:00.000Z',
        cancelledAt: '2030-01-04T00:00:00.000Z',
        event: rockSummary,
        canCancel: false,
      },
      {
        id: second,
        eventId: jazz.id,
        tickets: 1,
        totalPaise: 80000,
        status: 'confirmed',
        bookedAt: '2030-01-02T00:00:00.000Z',
        cancelledAt: null,
        event: {
          id: jazz.id,
          code: 'JAZZ',
          name: 'Jazz Evening',
          venue: 'Blue Frog, Pune',
          category: 'concert',
          startsAt: '2030-03-01T10:00:00.000Z',
        },
        canCancel: true,
      },
      {
        id: first,
        eventId: rock.id,
        tickets: 2,
        totalPaise: 100000,
        status: 'confirmed',
        bookedAt: '2030-01-01T00:00:00.000Z',
        cancelledAt: null,
        event: rockSummary,
        canCancel: true,
      },
    ]);
  });

  it('keeps bookings for started events, but they can no longer be cancelled', async () => {
    await bookAt('2030-01-01T00:00:00Z', jazz, 1);

    const [booking] = await myBookings('2030-03-01T10:00:00Z'); // the moment jazz starts

    expect(booking).toMatchObject({ status: 'confirmed', canCancel: false });
  });

  it('keeps the total a booking was made at when the ticket price changes later', async () => {
    await bookAt('2030-01-01T00:00:00Z', rock, 2);
    await pool.query('UPDATE events SET price_paise = 90000 WHERE id = $1', [rock.id]);

    const [booking] = await myBookings('2030-01-02T00:00:00Z');

    expect(booking.totalPaise).toBe(100000);
  });

  it('returns an empty list when I have no bookings', async () => {
    expect(await myBookings(TEST_NOW)).toEqual([]);
  });

  it('responds 401 without a token', async () => {
    const response = await request(buildTestApp(pool)).get('/api/bookings/me');

    expect(response.status).toBe(401);
  });
});
