import type pg from 'pg';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { buildTestApp } from '../setup/app.js';
import { createTestPool, resetDatabase } from '../setup/database.js';
import { newEventBody } from '../setup/events.js';
import { createUser, type TestUser } from '../setup/users.js';

describe('POST /api/events validation', () => {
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

  function createEvent(body: object) {
    return request(buildTestApp(pool))
      .post('/api/events')
      .set('Authorization', admin.bearer)
      .send(body);
  }

  async function eventCount(): Promise<number> {
    const { rows } = await pool.query<{ count: string }>('SELECT count(*) FROM events');
    return Number(rows[0]?.count);
  }

  const { code: _code, ...withoutCode } = newEventBody();
  const { venue: _venue, ...withoutVenue } = newEventBody();
  const { startsAt: _startsAt, ...withoutStartsAt } = newEventBody();
  const { seatsAvailable: _seats, ...withoutSeats } = newEventBody();

  it.each([
    ['code is missing', withoutCode, 'code'],
    ['code is shorter than 3 characters', { ...newEventBody(), code: 'AB' }, 'code'],
    ['code is longer than 20 characters', { ...newEventBody(), code: 'A'.repeat(21) }, 'code'],
    ['code contains a space', { ...newEventBody(), code: 'ROCK 26' }, 'code'],
    ['name is blank', { ...newEventBody(), name: '   ' }, 'name'],
    ['venue is missing', withoutVenue, 'venue'],
    ['category is not one of the four', { ...newEventBody(), category: 'opera' }, 'category'],
    ['startsAt is missing', withoutStartsAt, 'startsAt'],
    ['startsAt is not a date', { ...newEventBody(), startsAt: 'next friday' }, 'startsAt'],
    [
      'startsAt has no time zone offset',
      { ...newEventBody(), startsAt: '2030-06-01T19:30:00' },
      'startsAt',
    ],
    [
      'startsAt is a date without a time',
      { ...newEventBody(), startsAt: '2030-06-01' },
      'startsAt',
    ],
    ['pricePaise is negative', { ...newEventBody(), pricePaise: -1 }, 'pricePaise'],
    ['pricePaise is not a whole number', { ...newEventBody(), pricePaise: 1.5 }, 'pricePaise'],
    ['pricePaise is a string', { ...newEventBody(), pricePaise: '1500' }, 'pricePaise'],
    [
      'pricePaise is above ₹10,00,000',
      { ...newEventBody(), pricePaise: 100_000_001 },
      'pricePaise',
    ],
    ['seatsAvailable is missing', withoutSeats, 'seatsAvailable'],
    ['seatsAvailable is 0', { ...newEventBody(), seatsAvailable: 0 }, 'seatsAvailable'],
    ['seatsAvailable is negative', { ...newEventBody(), seatsAvailable: -5 }, 'seatsAvailable'],
    [
      'seatsAvailable is not a whole number',
      { ...newEventBody(), seatsAvailable: 2.5 },
      'seatsAvailable',
    ],
    [
      'seatsAvailable is above 100,000',
      { ...newEventBody(), seatsAvailable: 100_001 },
      'seatsAvailable',
    ],
    ['an unknown field is sent', { ...newEventBody(), discount: 10 }, 'discount'],
  ])('responds 400 VALIDATION_ERROR when %s', async (_case, body, field) => {
    const response = await createEvent(body);

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
    expect(response.body.error.message).toContain(field);
    expect(await eventCount()).toBe(0);
  });

  it('trims and uppercases the event code, and trims name and venue', async () => {
    const response = await createEvent({
      ...newEventBody(),
      code: '  rock-26 ',
      name: ' Rock Night ',
      venue: ' Arena, Mumbai ',
    });

    expect(response.status).toBe(201);
    expect(response.body.event).toMatchObject({
      code: 'ROCK-26',
      name: 'Rock Night',
      venue: 'Arena, Mumbai',
    });
  });
});
