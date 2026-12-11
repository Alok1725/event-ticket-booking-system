import express, { type Express } from 'express';
import type pg from 'pg';
import { errorHandler } from './shared/error-handler.js';
import { DomainError } from './shared/errors.js';

export interface AuthSettings {
  jwtSecret: string;
  tokenTtlSeconds: number;
  bcryptRounds: number;
}

/** Everything the app needs from outside, so tests can supply their own. */
export interface AppDependencies {
  pool: pg.Pool;
  auth: AuthSettings;
}

export function createApp(_dependencies: AppDependencies): Express {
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
