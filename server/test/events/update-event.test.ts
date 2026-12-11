import type pg from 'pg';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { buildTestApp } from '../setup/app.js';
import { createTestPool, resetDatabase } from '../setup/database.js';
import { insertEvent, type InsertedEvent } from '../setup/events.js';
import { createUser, type TestUser } from '../setup/users.js';

const UNKNOWN_ID = '00000000-0000-4000-8000-000000000000';

describe('PUT /api/events/:id', () => {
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
      seatsAvailable: 40,
    });
  });

  const newDetails = {
    code: 'JAZZ-26',
    name: 'Jazz Evening',
    venue: 'Blue Hall, Pune',
    category: 'theatre',
    startsAt: '2030-07-15T20:00:00+05:30',
    pricePaise: 99900,
  };

  function updateEvent(id: string, body: object, bearer = admin.bearer) {
    return request(buildTestApp(pool))
      .put(`/api/events/${id}`)
      .set('Authorization', bearer)
      .send(body);
  }

  it('lets an admin replace the details, keeps seatsAvailable, and responds 200', async () => {
    const response = await updateEvent(event.id, newDetails);

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      event: {
        id: event.id,
        ...newDetails,
        startsAt: '2030-07-15T14:30:00.000Z',
        seatsAvailable: 40,
      },
    });
    const { rows } = await pool.query<{ name: string }>('SELECT name FROM events WHERE id = $1', [
      event.id,
    ]);
    expect(rows[0]?.name).toBe('Jazz Evening');
  });

  it('responds 403 FORBIDDEN to a non-admin and changes nothing', async () => {
    const user = await createUser(pool, 'user');

    const response = await updateEvent(event.id, newDetails, user.bearer);

    expect(response.status).toBe(403);
    const { rows } = await pool.query<{ code: string }>('SELECT code FROM events WHERE id = $1', [
      event.id,
    ]);
    expect(rows[0]?.code).toBe('ROCK-26');
  });

  it('responds 404 EVENT_NOT_FOUND for an id that does not exist', async () => {
    const response = await updateEvent(UNKNOWN_ID, newDetails);

    expect(response.status).toBe(404);
    expect(response.body).toEqual({
      error: { code: 'EVENT_NOT_FOUND', message: 'Event not found' },
    });
  });

  it('responds 400 VALIDATION_ERROR for an id that is not a uuid', async () => {
    const response = await updateEvent('not-a-uuid', newDetails);

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
    expect(response.body.error.message).toContain('id');
  });

  it('responds 400 SEATS_NOT_EDITABLE when the body includes seatsAvailable, and keeps the seats', async () => {
    const response = await updateEvent(event.id, { ...newDetails, seatsAvailable: 500 });

    expect(response.status).toBe(400);
    expect(response.body).toEqual({
      error: {
        code: 'SEATS_NOT_EDITABLE',
        message: 'seatsAvailable cannot be changed here; use POST /api/events/:id/add-seats',
      },
    });
    const { rows } = await pool.query<{ seats_available: number }>(
      'SELECT seats_available FROM events WHERE id = $1',
      [event.id],
    );
    expect(rows[0]?.seats_available).toBe(40);
  });

  it('responds 400 VALIDATION_ERROR when a detail is missing, because PUT replaces them all', async () => {
    const { name: _name, ...withoutName } = newDetails;

    const response = await updateEvent(event.id, withoutName);

    expect(response.status).toBe(400);
    expect(response.body.error.message).toContain('name');
  });

  it("responds 409 EVENT_CODE_TAKEN when changing to another event's code", async () => {
    await insertEvent(pool, { code: 'JAZZ-26', startsAt: '2030-08-01T14:00:00Z' });

    const response = await updateEvent(event.id, { ...newDetails, code: 'jazz-26' });

    expect(response.status).toBe(409);
    expect(response.body).toEqual({
      error: { code: 'EVENT_CODE_TAKEN', message: 'Event code JAZZ-26 is already in use' },
    });
  });

  it('allows keeping the event its own code', async () => {
    const response = await updateEvent(event.id, { ...newDetails, code: 'ROCK-26' });

    expect(response.status).toBe(200);
    expect(response.body.event.code).toBe('ROCK-26');
  });
});
