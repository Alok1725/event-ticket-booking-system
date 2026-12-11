import type pg from 'pg';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { buildTestApp } from '../setup/app.js';
import { createTestPool, resetDatabase } from '../setup/database.js';

describe('POST /api/auth/register validation', () => {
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

  const valid = { name: 'Asha Rao', email: 'asha@example.com', password: 'correct-horse-battery' };

  function register(body: unknown) {
    return request(buildTestApp(pool))
      .post('/api/auth/register')
      .send(body as object);
  }

  async function userCount(): Promise<number> {
    const { rows } = await pool.query<{ count: string }>('SELECT count(*) FROM users');
    return Number(rows[0]?.count);
  }

  it.each([
    ['name is missing', { email: valid.email, password: valid.password }, 'name'],
    ['name is blank', { ...valid, name: '   ' }, 'name'],
    ['name is longer than 100 characters', { ...valid, name: 'a'.repeat(101) }, 'name'],
    ['name is not a string', { ...valid, name: 42 }, 'name'],
    ['email is missing', { name: valid.name, password: valid.password }, 'email'],
    ['email is not an email address', { ...valid, email: 'asha-at-example' }, 'email'],
    ['password is missing', { name: valid.name, email: valid.email }, 'password'],
    ['password is shorter than 8 characters', { ...valid, password: 'short' }, 'password'],
    // 37 characters but 74 bytes: bcrypt silently ignores everything past 72 bytes.
    ['password is longer than 72 bytes', { ...valid, password: 'é'.repeat(37) }, 'password'],
    ['a role is supplied', { ...valid, role: 'admin' }, 'role'],
    ['the body is not an object', [valid], 'object'],
  ])('responds 400 VALIDATION_ERROR when %s', async (_case, body, mentioned) => {
    const response = await register(body);

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
    expect(response.body.error.message).toContain(mentioned);
    expect(await userCount()).toBe(0);
  });

  it('trims the name and stores the email trimmed and in lowercase', async () => {
    const response = await register({
      ...valid,
      name: '  Asha Rao ',
      email: '  Asha@Example.COM ',
    });

    expect(response.status).toBe(201);
    expect(response.body.user).toMatchObject({ name: 'Asha Rao', email: 'asha@example.com' });
  });
});
