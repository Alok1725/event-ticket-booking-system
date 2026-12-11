import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';

describe('error handling', () => {
  it('responds 404 ROUTE_NOT_FOUND in the standard error shape for an unknown route', async () => {
    const response = await request(createApp()).get('/api/does-not-exist');

    expect(response.status).toBe(404);
    expect(response.body).toEqual({
      error: { code: 'ROUTE_NOT_FOUND', message: 'Route GET /api/does-not-exist not found' },
    });
  });

  it('responds 400 INVALID_JSON when the request body is malformed JSON', async () => {
    const response = await request(createApp())
      .post('/api/anything')
      .set('Content-Type', 'application/json')
      .send('{"tickets": 2');

    expect(response.status).toBe(400);
    expect(response.body).toEqual({
      error: { code: 'INVALID_JSON', message: 'Request body is not valid JSON' },
    });
  });
});
