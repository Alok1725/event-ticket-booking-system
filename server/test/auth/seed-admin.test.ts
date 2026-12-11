import type pg from 'pg';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { BcryptPasswordHasher } from '../../src/auth/password-hasher.js';
import { seedAdmin } from '../../src/auth/seed-admin.js';
import { PgUserRepository } from '../../src/auth/user.repository.js';
import { ValidationError } from '../../src/shared/errors.js';
import { buildTestApp, TEST_AUTH_SETTINGS } from '../setup/app.js';
import { createTestPool, resetDatabase } from '../setup/database.js';

describe('seedAdmin', () => {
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

  const admin = { name: 'Site Admin', email: 'admin@example.com', password: 'admin-password-1' };

  function seed(input: unknown) {
    return seedAdmin(
      new PgUserRepository(pool),
      new BcryptPasswordHasher(TEST_AUTH_SETTINGS.bcryptRounds),
      input,
    );
  }

  function login(email: string, password: string) {
    return request(buildTestApp(pool)).post('/api/auth/login').send({ email, password });
  }

  async function userCount(): Promise<number> {
    const { rows } = await pool.query<{ count: string }>('SELECT count(*) FROM users');
    return Number(rows[0]?.count);
  }

  it('creates an admin who can log in with the given password', async () => {
    await seed(admin);

    const response = await login(admin.email, admin.password);
    expect(response.status).toBe(200);
    expect(response.body.user).toMatchObject({ email: admin.email, role: 'admin' });
  });

  it('is safe to run again: keeps one account and applies the new password', async () => {
    await seed(admin);
    await seed({ ...admin, password: 'rotated-password-2' });

    expect(await userCount()).toBe(1);
    expect((await login(admin.email, 'rotated-password-2')).status).toBe(200);
    expect((await login(admin.email, admin.password)).status).toBe(401);
  });

  it('promotes an existing user with the same email to admin', async () => {
    await request(buildTestApp(pool))
      .post('/api/auth/register')
      .send({ name: 'Was A User', email: admin.email, password: 'user-password-0' });

    await seed(admin);

    const response = await login(admin.email, admin.password);
    expect(response.body.user.role).toBe('admin');
    expect(await userCount()).toBe(1);
  });

  it('applies the registration rules to the credentials and creates nothing if they fail', async () => {
    await expect(seed({ ...admin, password: 'short' })).rejects.toBeInstanceOf(ValidationError);
    expect(await userCount()).toBe(0);
  });
});
