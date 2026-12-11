import type pg from 'pg';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createTestPool, resetDatabase } from '../setup/database.js';

// The database is the last line of defence: these rules must hold even if
// application code has a bug, so they are tested directly against SQL.
describe('users table', () => {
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

  async function insertUser(values: { email?: string; role?: string } = {}) {
    const result = await pool.query<{ id: string; role: string; created_at: Date }>(
      `INSERT INTO users (name, email, password_hash, role)
       VALUES ('Asha', $1, 'hash', COALESCE($2, 'user'))
       RETURNING id, role, created_at`,
      [values.email ?? 'asha@example.com', values.role ?? null],
    );
    return result.rows[0];
  }

  it('generates a uuid id and a creation time, with role user by default', async () => {
    const { rows } = await pool.query<{ id: string; role: string; created_at: Date }>(
      `INSERT INTO users (name, email, password_hash)
       VALUES ('Asha', 'asha@example.com', 'hash') RETURNING id, role, created_at`,
    );

    expect(rows[0]?.id).toMatch(/^[0-9a-f-]{36}$/);
    expect(rows[0]?.role).toBe('user');
    expect(rows[0]?.created_at).toBeInstanceOf(Date);
  });

  it('rejects a second user with the same email', async () => {
    await insertUser();

    await expect(insertUser()).rejects.toMatchObject({
      code: '23505',
      constraint: 'users_email_key',
    });
  });

  it('rejects an email that is not stored in lowercase', async () => {
    await expect(insertUser({ email: 'Asha@Example.com' })).rejects.toMatchObject({
      code: '23514',
    });
  });

  it('rejects a role other than user or admin', async () => {
    await expect(insertUser({ role: 'superuser' })).rejects.toMatchObject({ code: '23514' });
  });
});
