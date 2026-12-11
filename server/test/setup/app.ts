import type pg from 'pg';
import { createApp, type AuthSettings } from '../../src/create-app.js';
import { TEST_NOW, TestClock } from './clock.js';

export const TEST_AUTH_SETTINGS: AuthSettings = {
  jwtSecret: 'test-only-secret-that-is-long-enough-for-hs256',
  tokenTtlSeconds: 3600,
  // The minimum bcrypt cost: keeps tests fast. Real config uses a higher cost.
  bcryptRounds: 4,
};

export function buildTestApp(pool: pg.Pool, clock = new TestClock(new Date(TEST_NOW))) {
  return createApp({ pool, auth: TEST_AUTH_SETTINGS, clock });
}
