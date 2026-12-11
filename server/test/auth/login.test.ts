import jwt from 'jsonwebtoken';
import type pg from 'pg';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { buildTestApp, TEST_AUTH_SETTINGS } from '../setup/app.js';
import { createTestPool, resetDatabase } from '../setup/database.js';

describe('POST /api/auth/login', () => {
  let pool: pg.Pool;
  beforeAll(() => {
    pool = createTestPool();
  });
  afterAll(async () => {
    await pool.end();
  });

  const account = {
    name: 'Asha Rao',
    email: 'asha@example.com',
    password: 'correct-horse-battery',
  };
  let userId: string;

  beforeEach(async () => {
    await resetDatabase(pool);
    const registered = await request(buildTestApp(pool)).post('/api/auth/register').send(account);
    userId = registered.body.user.id;
  });

  function login(body: unknown) {
    return request(buildTestApp(pool))
      .post('/api/auth/login')
      .send(body as object);
  }

  it('responds 200 with a token and the user for the right email and password', async () => {
    const response = await login({ email: account.email, password: account.password });

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      token: expect.any(String),
      user: { id: userId, name: 'Asha Rao', email: 'asha@example.com', role: 'user' },
    });
    const payload = jwt.verify(response.body.token, TEST_AUTH_SETTINGS.jwtSecret, {
      algorithms: ['HS256'],
    });
    expect(payload).toMatchObject({ sub: userId, role: 'user' });
  });

  it('matches the email regardless of surrounding spaces and letter case', async () => {
    const response = await login({ email: '  ASHA@Example.com ', password: account.password });

    expect(response.status).toBe(200);
    expect(response.body.user.id).toBe(userId);
  });
});
