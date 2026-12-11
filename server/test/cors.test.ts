import type pg from 'pg';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../src/create-app.js';
import { TEST_AUTH_SETTINGS } from './setup/app.js';
import { TEST_NOW, TestClock } from './setup/clock.js';
import { createTestPool } from './setup/database.js';

const CLIENT = 'https://tickets.example.com';

describe('CORS', () => {
  let pool: pg.Pool;
  beforeAll(() => {
    pool = createTestPool();
  });
  afterAll(async () => {
    await pool.end();
  });

  function app(clientOrigin?: string) {
    return createApp({
      pool,
      auth: TEST_AUTH_SETTINGS,
      clock: new TestClock(new Date(TEST_NOW)),
      clientOrigin,
    });
  }

  it('lets the configured client origin send a preflight for an authenticated request', async () => {
    const response = await request(app(CLIENT))
      .options('/api/events/search')
      .set('Origin', CLIENT)
      .set('Access-Control-Request-Method', 'GET')
      .set('Access-Control-Request-Headers', 'authorization,content-type');

    expect(response.status).toBe(204);
    expect(response.headers['access-control-allow-origin']).toBe(CLIENT);
    expect(response.headers['access-control-allow-headers']).toMatch(/authorization/i);
  });

  it('allows the configured client origin on a normal request', async () => {
    const response = await request(app(CLIENT)).get('/api/health').set('Origin', CLIENT);

    expect(response.headers['access-control-allow-origin']).toBe(CLIENT);
  });

  it('gives any other origin no CORS permission', async () => {
    const response = await request(app(CLIENT))
      .get('/api/health')
      .set('Origin', 'https://evil.example.com');

    expect(response.headers['access-control-allow-origin']).toBeUndefined();
  });

  it('allows no cross-origin calls at all when no client origin is configured', async () => {
    const response = await request(app()).get('/api/health').set('Origin', CLIENT);

    expect(response.headers['access-control-allow-origin']).toBeUndefined();
  });
});
