import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import type pg from 'pg';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { buildTestApp, TEST_AUTH_SETTINGS } from '../setup/app.js';
import { createTestPool, resetDatabase } from '../setup/database.js';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

describe('POST /api/auth/register', () => {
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

  function register(body: object) {
    return request(buildTestApp(pool)).post('/api/auth/register').send(body);
  }

  it('creates a user with role user and responds 201 with a token and the user', async () => {
    const response = await register(valid);

    expect(response.status).toBe(201);
    expect(response.body).toEqual({
      token: expect.any(String),
      user: {
        id: expect.stringMatching(UUID),
        name: 'Asha Rao',
        email: 'asha@example.com',
        role: 'user',
      },
    });

    const payload = jwt.verify(response.body.token, TEST_AUTH_SETTINGS.jwtSecret, {
      algorithms: ['HS256'],
    });
    expect(payload).toMatchObject({ sub: response.body.user.id, role: 'user' });
  });

  it('stores a bcrypt hash, never the password itself', async () => {
    await register(valid);

    const { rows } = await pool.query<{ password_hash: string }>(
      'SELECT password_hash FROM users WHERE email = $1',
      [valid.email],
    );
    const hash = rows[0]?.password_hash ?? '';
    expect(hash).not.toContain(valid.password);
    expect(hash).toMatch(/^\$2[aby]\$/);
    expect(await bcrypt.compare(valid.password, hash)).toBe(true);
  });

  it.each([
    ['exactly', 'asha@example.com'],
    ['except for letter case', 'ASHA@Example.com'],
  ])('responds 409 EMAIL_TAKEN when the email matches an existing one %s', async (_case, email) => {
    await register(valid);

    const response = await register({ ...valid, name: 'Someone Else', email });

    expect(response.status).toBe(409);
    expect(response.body).toEqual({
      error: { code: 'EMAIL_TAKEN', message: 'An account with this email already exists' },
    });
    const { rows } = await pool.query<{ count: string }>('SELECT count(*) FROM users');
    expect(Number(rows[0]?.count)).toBe(1);
  });
});
