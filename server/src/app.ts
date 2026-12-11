import express, { type Express } from 'express';
import { errorHandler } from './shared/error-handler.js';
import { DomainError } from './shared/errors.js';

export function createApp(): Express {
  const app = express();
  app.use(express.json());

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok' });
  });

  // Registered after every route, so it only runs when nothing else matched.
  app.use((req, _res, next) => {
    next(new DomainError(404, 'ROUTE_NOT_FOUND', `Route ${req.method} ${req.path} not found`));
  });

  app.use(errorHandler);

  return app;
}
