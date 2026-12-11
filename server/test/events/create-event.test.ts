import type pg from 'pg';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { buildTestApp } from '../setup/app.js';
import { createTestPool, resetDatabase } from '../setup/database.js';
import { newEventBody } from '../setup/events.js';
import { createUser } from '../setup/users.js';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

describe('POST /api/events', () => {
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

  function createEvent(body: object, bearer?: string) {
    const call = request(buildTestApp(pool)).post('/api/events').send(body);
    return bearer ? call.set('Authorization', bearer) : call;
  }

  async function eventCount(): Promise<number> {
    const { rows } = await pool.query<{ count: string }>('SELECT count(*) FROM events');
    return Number(rows[0]?.count);
  }

  it('lets an admin create an event and responds 201 with it', async () => {
    const admin = await createUser(pool, 'admin');

    const response = await createEvent(newEventBody(), admin.bearer);

    expect(response.status).toBe(201);
    expect(response.body).toEqual({
      event: {
        id: expect.stringMatching(UUID),
        ...newEventBody(),
        // The same instant, returned in UTC.
        startsAt: '2030-06-01T14:00:00.000Z',
      },
    });
    expect(await eventCount()).toBe(1);
  });

  it('responds 401 without a token', async () => {
    const response = await createEvent(newEventBody());

    expect(response.status).toBe(401);
    expect(await eventCount()).toBe(0);
  });

  it('responds 403 FORBIDDEN to a user who is not an admin, and creates nothing', async () => {
    const user = await createUser(pool, 'user');

    const response = await createEvent(newEventBody(), user.bearer);

    expect(response.status).toBe(403);
    expect(response.body.error.code).toBe('FORBIDDEN');
    expect(await eventCount()).toBe(0);
  });

  it.each([
    ['exactly', 'ROCK-26'],
    ['except for letter case', 'rock-26'],
  ])(
    'responds 409 EVENT_CODE_TAKEN when the code matches an existing event %s',
    async (_case, code) => {
      const admin = await createUser(pool, 'admin');
      await createEvent(newEventBody(), admin.bearer);

      const response = await createEvent(
        { ...newEventBody(), name: 'Another Night', code },
        admin.bearer,
      );

      expect(response.status).toBe(409);
      expect(response.body).toEqual({
        error: { code: 'EVENT_CODE_TAKEN', message: 'Event code ROCK-26 is already in use' },
      });
      expect(await eventCount()).toBe(1);
    },
  );
});
