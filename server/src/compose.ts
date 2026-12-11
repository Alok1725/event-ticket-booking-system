import type { Express } from 'express';
import pg from 'pg';
import { loadConfig } from './config.js';
import { createApp } from './create-app.js';
import { systemClock } from './shared/clock.js';

export interface Composed {
  app: Express;
  pool: pg.Pool;
  port: number;
}

/**
 * The real app, built from environment variables. Shared by the local entry
 * (src/main.ts, which listens on `port`) and the Vercel entry (src/index.ts).
 */
export function composeApp(env: Record<string, string | undefined>): Composed {
  const config = loadConfig(env);
  const pool = new pg.Pool({ connectionString: config.databaseUrl });
  const app = createApp({
    pool,
    auth: config.auth,
    clock: systemClock,
    clientOrigin: config.clientOrigin,
  });
  return { app, pool, port: config.port };
}
