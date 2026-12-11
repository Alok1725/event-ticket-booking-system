import { randomUUID } from 'node:crypto';
import type pg from 'pg';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { buildTestApp } from '../setup/app.js';
import { createTestPool, resetDatabase } from '../setup/database.js';
import { insertEvent, type InsertedEvent } from '../setup/events.js';
import { createUser, type TestUser } from '../setup/users.js';

// The test clock says it is 2030-01-01T00:00:00Z.
describe('POST /api/events/:id/book', () => {
  let pool: pg.Pool;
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
    user = await createUser(pool, 'user');
    event = await insertEvent(pool, {
      code: 'ROCK',
      startsAt: '2030-06-01T10:00:00Z',
      pricePaise: 50000,
      seatsAvailable: 10,
    });
  });

  function book(eventId: string, body: unknown, bearer = user.bearer) {
    return request(buildTestApp(pool))
      .post(`/api/events/${eventId}/book`)
      .set('Authorization', bearer)
      .send(body as object);
  }

  async function seatsLeft(): Promise<number> {
    const { rows } = await pool.query<{ seats: number }>(
      'SELECT seats_available AS seats FROM events WHERE id = $1',
      [event.id],
    );
    return rows[0]?.seats ?? Number.NaN;
  }

  it('books tickets: 201 with the booking, priced at the current ticket price', async () => {
    const response = await book(event.id, { tickets: 3 });

    expect(response.status).toBe(201);
    expect(response.body.booking).toEqual({
      id: expect.stringMatching(/^[0-9a-f-]{36}$/),
      eventId: event.id,
      tickets: 3,
      totalPaise: 150000,
      status: 'confirmed',
      bookedAt: '2030-01-01T00:00:00.000Z',
      cancelledAt: null,
    });
  });

  it('takes the booked tickets out of the seats available and records who booked', async () => {
    await book(event.id, { tickets: 3 });

    expect(await seatsLeft()).toBe(7);
    const { rows } = await pool.query('SELECT user_id FROM bookings');
    expect(rows).toEqual([{ user_id: user.id }]);
  });

  it('lets an admin book tickets for themselves', async () => {
    const admin = await createUser(pool, 'admin');

    const response = await book(event.id, { tickets: 1 }, admin.bearer);

    expect(response.status).toBe(201);
  });

  it('responds 404 EVENT_NOT_FOUND for an event that does not exist', async () => {
    const response = await book(randomUUID(), { tickets: 1 });

    expect(response.status).toBe(404);
    expect(response.body.error.code).toBe('EVENT_NOT_FOUND');
  });

  it('responds 400 VALIDATION_ERROR for an id that is not a uuid', async () => {
    const response = await book('not-a-uuid', { tickets: 1 });

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
  });

  it.each([
    ['zero', { tickets: 0 }],
    ['negative', { tickets: -2 }],
    ['a decimal', { tickets: 1.5 }],
    ['a numeric string', { tickets: '2' }],
    ['null', { tickets: null }],
    ['missing', {}],
    ['above the most seats an event can have', { tickets: 100_001 }],
  ])(
    'responds 400 VALIDATION_ERROR when tickets is %s, and takes no seats',
    async (_case, body) => {
      const response = await book(event.id, body);

      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe('VALIDATION_ERROR');
      expect(response.body.error.message).toMatch(/^tickets: /);
      expect(await seatsLeft()).toBe(10);
      expect((await pool.query('SELECT 1 FROM bookings')).rowCount).toBe(0);
    },
  );

  it('responds 400 VALIDATION_ERROR for an unknown field, and takes no seats', async () => {
    const response = await book(event.id, { tickets: 1, totalPaise: 1 });

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
    expect(await seatsLeft()).toBe(10);
  });

  it.each([
    ['started at this very moment', '2030-01-01T00:00:00Z', 10],
    ['started earlier', '2029-12-31T18:00:00Z', 10],
    // Both reasons apply; "it has started" is the one that cannot change.
    ['started and is also sold out', '2029-12-31T18:00:00Z', 0],
  ])(
    'responds 409 EVENT_STARTED for an event that %s, taking no seats',
    async (_case, startsAt, seatsAvailable) => {
      const started = await insertEvent(pool, { code: 'STARTED', startsAt, seatsAvailable });

      const response = await book(started.id, { tickets: 1 });

      expect(response.status).toBe(409);
      expect(response.body.error.code).toBe('EVENT_STARTED');
      const { rows } = await pool.query(
        'SELECT seats_available AS seats FROM events WHERE id = $1',
        [started.id],
      );
      expect(rows[0].seats).toBe(seatsAvailable);
    },
  );

  it('responds 401 without a token and takes no seats', async () => {
    const response = await request(buildTestApp(pool))
      .post(`/api/events/${event.id}/book`)
      .send({ tickets: 1 });

    expect(response.status).toBe(401);
    expect(await seatsLeft()).toBe(10);
  });
});
