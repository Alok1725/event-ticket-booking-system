import { randomUUID } from 'node:crypto';
import type pg from 'pg';
import { JwtTokenService } from '../../src/auth/token-service.js';
import type { Role } from '../../src/auth/user.js';
import { TEST_AUTH_SETTINGS } from './app.js';

const tokens = new JwtTokenService(
  TEST_AUTH_SETTINGS.jwtSecret,
  TEST_AUTH_SETTINGS.tokenTtlSeconds,
);

export interface TestUser {
  id: string;
  /** Ready to use as the Authorization header value. */
  bearer: string;
}

/**
 * Inserts a user directly and issues a real token for them. Skips bcrypt and
 * the register endpoint, which have their own tests, to keep other tests fast.
 */
export async function createUser(pool: pg.Pool, role: Role = 'user'): Promise<TestUser> {
  const { rows } = await pool.query<{ id: string }>(
    `INSERT INTO users (name, email, password_hash, role)
     VALUES ('Test User', $1, 'not-a-real-hash', $2) RETURNING id`,
    [`${randomUUID()}@example.com`, role],
  );
  const id = (rows[0] as { id: string }).id;
  return { id, bearer: `Bearer ${tokens.issue({ id, role })}` };
}
