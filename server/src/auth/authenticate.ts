import type { RequestHandler } from 'express';
import type { Role } from './user.js';
import type { TokenService } from './token-service.js';

/** Who is making the request, as proven by their token. */
export interface AuthenticatedUser {
  id: string;
  role: Role;
}

// Lets handlers read req.user with a proper type.
declare module 'express-serve-static-core' {
  interface Request {
    user?: AuthenticatedUser;
  }
}

export function authenticate(_tokens: TokenService): RequestHandler {
  return (_req, _res, next) => {
    next();
  };
}
