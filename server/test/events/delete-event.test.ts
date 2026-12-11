import type pg from 'pg';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { buildTestApp } from '../setup/app.js';
import { createTestPool, resetDatabase } from '../setup/database.js';
import { insertEvent, type InsertedEvent } from '../setup/events.js';
import { createUser, type TestUser } from '../setup/users.js';

describe('DELETE /api/events/:id', () => {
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
    event = await insertEvent(pool, { code: 'ROCK-26', startsAt: '2030-06-01T14:00:00Z' });
  });

  function deleteEvent(id: string, bearer = admin.bearer) {
    return request(buildTestApp(pool)).delete(`/api/events/${id}`).set('Authorization', bearer);
  }

  async function eventExists(id: string): Promise<boolean> {
    const { rows } = await pool.query('SELECT 1 FROM events WHERE id = $1', [id]);
    return rows.length === 1;
  }

  it('lets an admin delete an event and responds 204 with no body', async () => {
    const response = await deleteEvent(event.id);

    expect(response.status).toBe(204);
    expect(response.text).toBe('');
    expect(await eventExists(event.id)).toBe(false);
  });

  it('responds 403 FORBIDDEN to a non-admin and keeps the event', async () => {
    const user = await createUser(pool, 'user');

    const response = await deleteEvent(event.id, user.bearer);

    expect(response.status).toBe(403);
    expect(await eventExists(event.id)).toBe(true);
  });

  it('responds 404 EVENT_NOT_FOUND for an id that does not exist', async () => {
    const response = await deleteEvent('00000000-0000-4000-8000-000000000000');

    expect(response.status).toBe(404);
    expect(response.body.error.code).toBe('EVENT_NOT_FOUND');
  });

  it.each([
    ['a confirmed booking', 'confirmed', null],
    ['only a cancelled booking', 'cancelled', '2030-01-01T00:00:00Z'],
  ])(
    'responds 409 EVENT_HAS_BOOKINGS for an event with %s, and keeps it',
    async (_case, status, cancelledAt) => {
      const user = await createUser(pool, 'user');
      await pool.query(
        `INSERT INTO bookings (user_id, event_id, tickets, total_paise, status, cancelled_at)
         VALUES ($1, $2, 1, 50000, $3, $4)`,
        [user.id, event.id, status, cancelledAt],
      );

      const response = await deleteEvent(event.id);

      expect(response.status).toBe(409);
      expect(response.body.error.code).toBe('EVENT_HAS_BOOKINGS');
      expect(await eventExists(event.id)).toBe(true);
    },
  );

  it('responds 400 VALIDATION_ERROR for an id that is not a uuid', async () => {
    const response = await deleteEvent('42');

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
  });
});
