import type pg from 'pg';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { buildTestApp } from '../setup/app.js';
import { TestClock } from '../setup/clock.js';
import { createTestPool, resetDatabase } from '../setup/database.js';
import { insertEvent, type InsertedEvent } from '../setup/events.js';
import { createUser, type TestUser } from '../setup/users.js';

describe('POST /api/events/:id/add-seats', () => {
  let pool: pg.Pool;
  let admin: TestUser;
  let event: InsertedEvent;
  beforeAll(() => {
    pool = createTestPool();
  });
  afterAll(async () => {
    await pool.end();
  });
  beforeEach(async () => {
    await resetDatabase(pool);
    admin = await createUser(pool, 'admin');
    event = await insertEvent(pool, {
      code: 'ROCK-26',
      startsAt: '2030-06-01T14:00:00Z',
      seatsAvailable: 10,
    });
  });

  function addSeats(id: string, body: unknown, bearer = admin.bearer, app = buildTestApp(pool)) {
    return request(app)
      .post(`/api/events/${id}/add-seats`)
      .set('Authorization', bearer)
      .send(body as object);
  }

  async function seatsOf(id: string): Promise<number> {
    const { rows } = await pool.query<{ seats_available: number }>(
      'SELECT seats_available FROM events WHERE id = $1',
      [id],
    );
    return rows[0]?.seats_available ?? Number.NaN;
  }

  it('adds the seats and responds 200 with the updated event', async () => {
    const response = await addSeats(event.id, { seats: 50 });

    expect(response.status).toBe(200);
    expect(response.body.event).toMatchObject({ id: event.id, seatsAvailable: 60 });
    expect(await seatsOf(event.id)).toBe(60);
  });

  it.each([
    ['seats is 0', { seats: 0 }],
    ['seats is negative', { seats: -1 }],
    ['seats is not a whole number', { seats: 1.5 }],
    ['seats is a string', { seats: '5' }],
    ['seats is null', { seats: null }],
    ['seats is missing', {}],
    ['seats is above 100,000', { seats: 100_001 }],
    ['an unknown field is sent', { seats: 5, price: 1 }],
  ])('responds 400 VALIDATION_ERROR and keeps the seats when %s', async (_case, body) => {
    const response = await addSeats(event.id, body);

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
    expect(await seatsOf(event.id)).toBe(10);
  });

  it('responds 403 FORBIDDEN to a non-admin and keeps the seats', async () => {
    const user = await createUser(pool, 'user');

    const response = await addSeats(event.id, { seats: 5 }, user.bearer);

    expect(response.status).toBe(403);
    expect(await seatsOf(event.id)).toBe(10);
  });

  it('responds 404 EVENT_NOT_FOUND for an id that does not exist', async () => {
    const response = await addSeats('00000000-0000-4000-8000-000000000000', { seats: 5 });

    expect(response.status).toBe(404);
    expect(response.body.error.code).toBe('EVENT_NOT_FOUND');
  });

  it('still works after the event has started (agreed decision)', async () => {
    const afterStart = buildTestApp(pool, new TestClock(new Date('2030-06-02T00:00:00Z')));

    const response = await addSeats(event.id, { seats: 5 }, admin.bearer, afterStart);

    expect(response.status).toBe(200);
    expect(await seatsOf(event.id)).toBe(15);
  });
});
