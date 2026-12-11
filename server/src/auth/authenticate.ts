import type { Request, RequestHandler } from 'express';
import { UnauthenticatedError } from '../shared/errors.js';
import type { TokenService } from './token-service.js';
import type { AuthenticatedUser } from './user.js';

// Lets handlers read req.user with a proper type.
declare module 'express-serve-static-core' {
  interface Request {
    user?: AuthenticatedUser;
  }
}

/** The single 401 for every token problem: callers learn nothing about why. */
export function invalidTokenError(): UnauthenticatedError {
  return new UnauthenticatedError('UNAUTHENTICATED', 'Missing or invalid authentication token');
}

/** Requires "Authorization: Bearer <token>" and sets req.user from it. */
export function authenticate(tokens: TokenService): RequestHandler {
  return (req, _res, next) => {
    const [scheme, token] = (req.headers.authorization ?? '').split(' ');
    const user = scheme === 'Bearer' && token ? tokens.verify(token) : null;
    if (!user) {
      next(invalidTokenError());
      return;
    }
    req.user = user;
    next();
  };
}

/** The user set by authenticate(). Fails closed if authenticate() is not mounted. */
export function currentUser(req: Request): AuthenticatedUser {
  if (!req.user) {
    throw invalidTokenError();
  }
  return req.user;
}
