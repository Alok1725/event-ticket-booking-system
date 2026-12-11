import type { Express } from 'express';
import type pg from 'pg';

export interface Composed {
  app: Express;
  pool: pg.Pool;
  port: number;
}

// RED stub: the tests come first.
export function composeApp(_env: Record<string, string | undefined>): Composed {
  throw new Error('not implemented');
}
