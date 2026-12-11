import type pg from 'pg';

export async function migrate(_pool: pg.Pool, _migrationsDir: string): Promise<string[]> {
  return Promise.resolve([]);
}
