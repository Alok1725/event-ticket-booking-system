import type pg from 'pg';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { buildTestApp } from '../setup/app.js';
import { TEST_NOW } from '../setup/clock.js';
import { createTestPool, resetDatabase } from '../setup/database.js';
import { insertEvent } from '../setup/events.js';
import { createUser } from '../setup/users.js';

describe('GET /api/events', () => {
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

  // The test clock says it is TEST_NOW (2030-01-01T00:00:00Z).
  it('lists only upcoming events, soonest first, including sold-out ones', async () => {
    await insertEvent(pool, { code: 'LATER', startsAt: '2030-03-01T10:00:00Z' });
    await insertEvent(pool, { code: 'PAST', startsAt: '2029-12-31T23:59:00Z' });
    await insertEvent(pool, { code: 'STARTING-NOW', startsAt: TEST_NOW });
    await insertEvent(pool, { code: 'SOON', startsAt: '2030-01-02T10:00:00Z', seatsAvailable: 0 });
    const user = await createUser(pool, 'user');

    const response = await request(buildTestApp(pool))
      .get('/api/events')
      .set('Authorization', user.bearer);

    expect(response.status).toBe(200);
    expect(response.body.events.map((event: { code: string }) => event.code)).toEqual([
      'SOON',
      'LATER',
    ]);
    expect(response.body.events[0]).toEqual({
      id: expect.any(String),
      code: 'SOON',
      name: 'SOON night',
      venue: 'Arena',
      category: 'concert',
      startsAt: '2030-01-02T10:00:00.000Z',
      pricePaise: 50000,
      seatsAvailable: 0,
    });
  });

  it('responds 200 with an empty list when there are no upcoming events', async () => {
    const user = await createUser(pool, 'user');

    const response = await request(buildTestApp(pool))
      .get('/api/events')
      .set('Authorization', user.bearer);

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ events: [] });
  });

  it('responds 401 without a token', async () => {
    const response = await request(buildTestApp(pool)).get('/api/events');

    expect(response.status).toBe(401);
  });
});
