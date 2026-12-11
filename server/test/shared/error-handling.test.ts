import type pg from 'pg';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { buildTestApp } from '../setup/app.js';
import { createTestPool } from '../setup/database.js';

describe('error handling', () => {
  let pool: pg.Pool;
  beforeAll(() => {
    pool = createTestPool();
  });
  afterAll(async () => {
    await pool.end();
  });

  it('responds 404 ROUTE_NOT_FOUND in the standard error shape for an unknown route', async () => {
    const response = await request(buildTestApp(pool)).get('/api/does-not-exist');

    expect(response.status).toBe(404);
    expect(response.body).toEqual({
      error: { code: 'ROUTE_NOT_FOUND', message: 'Route GET /api/does-not-exist not found' },
    });
  });

  it('responds 400 INVALID_JSON when the request body is malformed JSON', async () => {
    const response = await request(buildTestApp(pool))
      .post('/api/anything')
      .set('Content-Type', 'application/json')
      .send('{"tickets": 2');

    expect(response.status).toBe(400);
    expect(response.body).toEqual({
      error: { code: 'INVALID_JSON', message: 'Request body is not valid JSON' },
    });
  });
});
