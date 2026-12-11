import { Router } from 'express';
import { authenticate } from '../auth/authenticate.js';
import type { TokenService } from '../auth/token-service.js';
import type { BookingsController } from './bookings.controller.js';

/** Mounted at /api: booking routes live under both /events and /bookings. */
export function bookingsRoutes(controller: BookingsController, tokens: TokenService): Router {
  const router = Router();
  // Per route, not router.use(): at /api, a router-wide check would also
  // answer 401 for every unknown /api path instead of 404.
  const loggedIn = authenticate(tokens);
  router.post('/events/:id/book', loggedIn, controller.book);
  router.get('/bookings/me', loggedIn, controller.listMine);
  router.post('/bookings/:id/cancel', loggedIn, controller.cancel);
  return router;
}
