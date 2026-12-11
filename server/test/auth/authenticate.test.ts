import express from 'express';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { authenticate, currentUser } from '../../src/auth/authenticate.js';
import { JwtTokenService } from '../../src/auth/token-service.js';
import { errorHandler } from '../../src/shared/error-handler.js';
import { TEST_AUTH_SETTINGS } from '../setup/app.js';

const SECRET = TEST_AUTH_SETTINGS.jwtSecret;
const USER_ID = '6f1c2b1e-8f3a-4c55-9b0e-2a7d4e9c1f00';
const tokens = new JwtTokenService(SECRET, TEST_AUTH_SETTINGS.tokenTtlSeconds);

function protectedApp() {
  const app = express();
  app.get('/whoami', authenticate(tokens), (req, res) => {
    res.json(req.user);
  });
  app.use(errorHandler);
  return app;
}

function sign(payload: object, options: jwt.SignOptions = {}, secret = SECRET): string {
  return jwt.sign(payload, secret, { algorithm: 'HS256', expiresIn: 60, ...options });
}

// An unsigned token: header {"alg":"none"}, a payload, and an empty signature.
function unsignedToken(): string {
  const encode = (value: object) => Buffer.from(JSON.stringify(value)).toString('base64url');
  return `${encode({ alg: 'none', typ: 'JWT' })}.${encode({ sub: USER_ID, role: 'admin' })}.`;
}

describe('authenticate middleware', () => {
  it('lets a request with a valid bearer token through and exposes the user id and role', async () => {
    const token = tokens.issue({ id: USER_ID, role: 'admin' });

    const response = await request(protectedApp())
      .get('/whoami')
      .set('Authorization', `Bearer ${token}`);

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ id: USER_ID, role: 'admin' });
  });

  it.each([
    ['there is no Authorization header', undefined],
    ['the scheme is not Bearer', `Basic ${Buffer.from('a:b').toString('base64')}`],
    ['the bearer value is empty', 'Bearer '],
    ['the token is not a JWT', 'Bearer not-a-jwt'],
    [
      'the token is signed with a different secret',
      `Bearer ${sign({ role: 'user' }, { subject: USER_ID }, 'another-secret-another-secret-another')}`,
    ],
    [
      'the token has expired',
      // Expired a minute ago.
      `Bearer ${sign({ role: 'user' }, { subject: USER_ID, expiresIn: -60 })}`,
    ],
    ['the token is unsigned (alg "none")', `Bearer ${unsignedToken()}`],
    ['the token has no subject', `Bearer ${sign({ role: 'user' })}`],
    [
      'the token has an unknown role',
      `Bearer ${sign({ role: 'superuser' }, { subject: USER_ID })}`,
    ],
  ])('responds 401 UNAUTHENTICATED when %s', async (_case, header) => {
    let call = request(protectedApp()).get('/whoami');
    if (header !== undefined) {
      call = call.set('Authorization', header);
    }

    const response = await call;

    expect(response.status).toBe(401);
    expect(response.body).toEqual({
      error: { code: 'UNAUTHENTICATED', message: 'Missing or invalid authentication token' },
    });
  });
});

describe('currentUser', () => {
  function appWith(...guards: express.RequestHandler[]) {
    const app = express();
    app.get('/me', ...guards, (req, res) => {
      res.json(currentUser(req));
    });
    app.use(errorHandler);
    return app;
  }

  it('returns the user that authenticate() set on the request', async () => {
    const response = await request(appWith(authenticate(tokens)))
      .get('/me')
      .set('Authorization', `Bearer ${tokens.issue({ id: USER_ID, role: 'user' })}`);

    expect(response.body).toEqual({ id: USER_ID, role: 'user' });
  });

  it('fails closed with 401 when authenticate() is missing in front of the handler', async () => {
    const response = await request(appWith()).get('/me');

    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe('UNAUTHENTICATED');
  });
});
