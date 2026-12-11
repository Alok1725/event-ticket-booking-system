import express from 'express';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { authenticate } from '../../src/auth/authenticate.js';
import { requireRole } from '../../src/auth/require-role.js';
import { JwtTokenService } from '../../src/auth/token-service.js';
import type { Role } from '../../src/auth/user.js';
import { errorHandler } from '../../src/shared/error-handler.js';
import { TEST_AUTH_SETTINGS } from '../setup/app.js';

const tokens = new JwtTokenService(
  TEST_AUTH_SETTINGS.jwtSecret,
  TEST_AUTH_SETTINGS.tokenTtlSeconds,
);
const USER_ID = '6f1c2b1e-8f3a-4c55-9b0e-2a7d4e9c1f00';

function appWith(...guards: express.RequestHandler[]) {
  const app = express();
  app.get('/admin-only', ...guards, (_req, res) => {
    res.json({ ok: true });
  });
  app.use(errorHandler);
  return app;
}

function bearer(role: Role): string {
  return `Bearer ${tokens.issue({ id: USER_ID, role })}`;
}

describe('requireRole middleware', () => {
  it('lets an admin through to an admin-only route', async () => {
    const response = await request(appWith(authenticate(tokens), requireRole('admin')))
      .get('/admin-only')
      .set('Authorization', bearer('admin'));

    expect(response.status).toBe(200);
  });

  it('responds 403 FORBIDDEN to a logged-in user who is not an admin', async () => {
    const response = await request(appWith(authenticate(tokens), requireRole('admin')))
      .get('/admin-only')
      .set('Authorization', bearer('user'));

    expect(response.status).toBe(403);
    expect(response.body).toEqual({
      error: { code: 'FORBIDDEN', message: 'You do not have permission to do this' },
    });
  });

  it('fails closed with 401 if mounted without authenticate in front of it', async () => {
    const response = await request(appWith(requireRole('admin'))).get('/admin-only');

    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe('UNAUTHENTICATED');
  });
});
