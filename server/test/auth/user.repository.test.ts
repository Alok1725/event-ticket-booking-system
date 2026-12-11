import type pg from 'pg';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { PgUserRepository } from '../../src/auth/user.repository.js';
import { ConflictError } from '../../src/shared/errors.js';
import { createTestPool, resetDatabase } from '../setup/database.js';

describe('PgUserRepository.create', () => {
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

  it('only translates the duplicate-email violation; other database errors pass through unchanged', async () => {
    const repository = new PgUserRepository(pool);

    // Bypasses the HTTP validation on purpose, to reach the name CHECK constraint.
    const attempt = repository.create({
      name: 'a'.repeat(101),
      email: 'asha@example.com',
      passwordHash: 'hash',
    });

    await expect(attempt).rejects.toMatchObject({ code: '23514' });
    await expect(attempt).rejects.not.toBeInstanceOf(ConflictError);
  });
});
