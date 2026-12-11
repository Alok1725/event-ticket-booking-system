import type pg from 'pg';
import { createApp, type AuthSettings } from '../../src/app.js';

export const TEST_AUTH_SETTINGS: AuthSettings = {
  jwtSecret: 'test-only-secret-that-is-long-enough-for-hs256',
  tokenTtlSeconds: 3600,
  // The minimum bcrypt cost: keeps tests fast. Real config uses a higher cost.
  bcryptRounds: 4,
};

export function buildTestApp(pool: pg.Pool) {
  return createApp({ pool, auth: TEST_AUTH_SETTINGS });
}
