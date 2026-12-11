import type pg from 'pg';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { PgEventRepository } from '../../src/events/event.repository.js';
import { ConflictError } from '../../src/shared/errors.js';
import { createTestPool, resetDatabase } from '../setup/database.js';

describe('PgEventRepository.create', () => {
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

  it('only translates the duplicate-code violation; other database errors pass through unchanged', async () => {
    // Bypasses HTTP validation on purpose, to reach the seats CHECK constraint.
    const attempt = new PgEventRepository(pool).create({
      code: 'ROCK-26',
      name: 'Rock Night',
      venue: 'Arena',
      category: 'concert',
      startsAt: new Date('2030-06-01T14:00:00Z'),
      pricePaise: 1000,
      seatsAvailable: -1,
    });

    await expect(attempt).rejects.toMatchObject({ code: '23514' });
    await expect(attempt).rejects.not.toBeInstanceOf(ConflictError);
  });
});

describe('PgEventRepository.update', () => {
  let pool: pg.Pool;
  beforeAll(() => {
    pool = createTestPool();
  });
  afterAll(async () => {
    await pool.end();
  });

  it('returns null when no event has the id', async () => {
    const updated = await new PgEventRepository(pool).update(
      '00000000-0000-4000-8000-000000000000',
      {
        code: 'ROCK-26',
        name: 'Rock Night',
        venue: 'Arena',
        category: 'concert',
        startsAt: new Date('2030-06-01T14:00:00Z'),
        pricePaise: 1000,
      },
      new Date('2030-01-01T00:00:00Z'),
    );

    expect(updated).toBeNull();
  });
});

describe('PgEventRepository.delete', () => {
  let pool: pg.Pool;
  beforeAll(() => {
    pool = createTestPool();
  });
  afterAll(async () => {
    await pool.end();
  });

  it('only translates the has-bookings violation; other database errors pass through unchanged', async () => {
    // Bypasses the HTTP uuid check on purpose, so PostgreSQL rejects the id itself.
    const attempt = new PgEventRepository(pool).delete('not-a-uuid');

    await expect(attempt).rejects.toMatchObject({ code: '22P02' }); // invalid_text_representation
    await expect(attempt).rejects.not.toBeInstanceOf(ConflictError);
  });
});
