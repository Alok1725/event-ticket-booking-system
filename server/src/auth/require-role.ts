import type { RequestHandler } from 'express';
import type { Role } from './user.js';

export function requireRole(_role: Role): RequestHandler {
  return (_req, _res, next) => {
    next();
  };
}
