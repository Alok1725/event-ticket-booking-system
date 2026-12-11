import type pg from 'pg';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { buildTestApp } from '../setup/app.js';
import { TestClock } from '../setup/clock.js';
import { createTestPool, resetDatabase } from '../setup/database.js';
import { newEventBody } from '../setup/events.js';
import { createUser, type TestUser } from '../setup/users.js';

describe('POST /api/events in the past', () => {
  let pool: pg.Pool;
  let admin: TestUser;
  beforeAll(() => {
    pool = createTestPool();
  });
  afterAll(async () => {
    await pool.end();
  });
  beforeEach(async () => {
    await resetDatabase(pool);
    admin = await createUser(pool, 'admin');
  });

  // newEventBody() starts at 2030-06-01T14:00:00Z.
  const STARTS_AT = '2030-06-01T14:00:00Z';

  function createEventAt(now: string) {
    return request(buildTestApp(pool, new TestClock(new Date(now))))
      .post('/api/events')
      .set('Authorization', admin.bearer)
      .send(newEventBody());
  }

  it('rejects an event whose start has already passed with 400 EVENT_IN_PAST', async () => {
    const response = await createEventAt('2030-07-01T00:00:00Z');

    expect(response.status).toBe(400);
    expect(response.body).toEqual({
      error: { code: 'EVENT_IN_PAST', message: 'startsAt: the event must start in the future' },
    });
  });

  it('rejects an event starting at this exact moment, which has already started', async () => {
    const response = await createEventAt(STARTS_AT);

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('EVENT_IN_PAST');
  });

  it('accepts an event starting one minute from now', async () => {
    const response = await createEventAt('2030-06-01T13:59:00Z');

    expect(response.status).toBe(201);
  });
});
