import type { RequestHandler } from 'express';
import { ForbiddenError, UnauthenticatedError } from '../shared/errors.js';
import type { Role } from './user.js';

/** Allows the request only if the authenticated user has `role`. Mount after authenticate. */
export function requireRole(role: Role): RequestHandler {
  return (req, _res, next) => {
    if (!req.user) {
      // Fail closed: a missing authenticate() in front must never mean "allowed".
      next(new UnauthenticatedError('UNAUTHENTICATED', 'Missing or invalid authentication token'));
      return;
    }
    if (req.user.role !== role) {
      next(new ForbiddenError());
      return;
    }
    next();
  };
}
