import { Router } from 'express';
import { authenticate } from '../auth/authenticate.js';
import { requireRole } from '../auth/require-role.js';
import type { TokenService } from '../auth/token-service.js';
import type { EventsController } from './events.controller.js';

export function eventsRoutes(controller: EventsController, tokens: TokenService): Router {
  const router = Router();
  // Every events endpoint needs a logged-in user; admin-only ones add requireRole.
  router.use(authenticate(tokens));
  router.get('/', controller.list);
  // Registered before any '/:id' route so "search" is never read as an id.
  router.get('/search', controller.search);
  router.post('/', requireRole('admin'), controller.create);
  router.put('/:id', requireRole('admin'), controller.update);
  router.delete('/:id', requireRole('admin'), controller.delete);
  router.post('/:id/add-seats', requireRole('admin'), controller.addSeats);
  return router;
}
