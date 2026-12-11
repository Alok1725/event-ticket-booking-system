import type pg from 'pg';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { buildTestApp } from './setup/app.js';
import { createTestPool } from './setup/database.js';

describe('security headers', () => {
  let pool: pg.Pool;
  beforeAll(() => {
    pool = createTestPool();
  });
  afterAll(async () => {
    await pool.end();
  });

  it('sends protective headers and does not advertise the framework', async () => {
    const response = await request(buildTestApp(pool)).get('/api/health');

    expect(response.headers['x-content-type-options']).toBe('nosniff');
    expect(response.headers['x-frame-options']).toBe('SAMEORIGIN');
    expect(response.headers['strict-transport-security']).toMatch(/max-age=\d+/);
    expect(response.headers['x-powered-by']).toBeUndefined();
  });

  it('sends the same headers on error responses', async () => {
    const response = await request(buildTestApp(pool)).get('/api/no-such-route');

    expect(response.status).toBe(404);
    expect(response.headers['x-content-type-options']).toBe('nosniff');
  });

  // Responses can be per-user (GET /api/bookings/me), and a CDN in front of
  // the API (such as a Vercel rewrite) must never serve one user's data to another.
  it.each(['/api/health', '/api/events', '/api/no-such-route'])(
    'tells every cache not to store %s',
    async (path) => {
      const response = await request(buildTestApp(pool)).get(path);

      expect(response.headers['cache-control']).toBe('no-store');
    },
  );
});
