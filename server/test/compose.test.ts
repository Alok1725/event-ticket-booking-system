import request from 'supertest';
import { afterEach, describe, expect, it } from 'vitest';
import { composeApp, type Composed } from '../src/compose.js';
import { testDatabaseUrl } from './setup/test-database.js';

const env = { DATABASE_URL: testDatabaseUrl(), JWT_SECRET: 'x'.repeat(32), PORT: '4321' };

describe('composeApp', () => {
  let composed: Composed | undefined;
  afterEach(async () => {
    await composed?.pool.end();
    composed = undefined;
  });

  it('builds the real app from environment variables', async () => {
    composed = composeApp(env);

    const health = await request(composed.app).get('/api/health');

    expect(health.status).toBe(200);
    expect(composed.port).toBe(4321);
  });

  it('connects the app to the configured database', async () => {
    composed = composeApp(env);

    // A login for an unknown user has to ask the database before it can refuse.
    const response = await request(composed.app)
      .post('/api/auth/login')
      .send({ email: 'nobody@example.com', password: 'whatever-password' });

    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe('INVALID_CREDENTIALS');
  });

  it('refuses to start with an invalid configuration', () => {
    expect(() => composeApp({ DATABASE_URL: 'not a url' })).toThrow(/Invalid configuration/);
  });
});
