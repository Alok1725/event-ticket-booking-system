import type pg from 'pg';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createTestPool, resetDatabase } from '../setup/database.js';

// Database-level guarantees, tested directly against SQL so they hold even
// if application code has a bug.
describe('events table', () => {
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

  const valid = {
    code: 'ROCK-26',
    category: 'concert',
    price_paise: 150000,
    seats_available: 100,
  };

  async function insertEvent(overrides: Partial<typeof valid> = {}) {
    const event = { ...valid, ...overrides };
    const { rows } = await pool.query<{ id: string }>(
      `INSERT INTO events (code, name, venue, category, starts_at, price_paise, seats_available)
       VALUES ($1, 'Rock Night', 'Arena', $2, '2030-06-01T19:30:00+05:30', $3, $4)
       RETURNING id`,
      [event.code, event.category, event.price_paise, event.seats_available],
    );
    return rows[0];
  }

  it('generates a uuid id and stores the start as a timestamp with time zone', async () => {
    const inserted = await insertEvent();
    const { rows } = await pool.query<{ starts_at: Date }>(
      'SELECT starts_at FROM events WHERE id = $1',
      [inserted?.id],
    );

    expect(inserted?.id).toMatch(/^[0-9a-f-]{36}$/);
    expect(rows[0]?.starts_at.toISOString()).toBe('2030-06-01T14:00:00.000Z');
  });

  it('rejects a second event with the same code', async () => {
    await insertEvent();

    await expect(insertEvent()).rejects.toMatchObject({
      code: '23505',
      constraint: 'events_code_key',
    });
  });

  it.each([
    ['a code that is not uppercase', { code: 'rock-26' }],
    ['a negative number of seats', { seats_available: -1 }],
    ['a negative price', { price_paise: -1 }],
    ['an unknown category', { category: 'opera' }],
  ])('rejects %s', async (_case, overrides) => {
    await expect(insertEvent(overrides)).rejects.toMatchObject({ code: '23514' });
  });
});
