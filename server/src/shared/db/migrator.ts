import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import type pg from 'pg';
import { inTransaction } from './transaction.js';

export async function migrate(pool: pg.Pool, migrationsDir: string): Promise<string[]> {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      name       text PRIMARY KEY,
      applied_at timestamptz NOT NULL DEFAULT now()
    )`);

  // Plain code-unit sort, not locale-aware: zero-padded prefixes (001_, 002_)
  // then order the same way on every machine.
  const files = (await readdir(migrationsDir)).filter((file) => file.endsWith('.sql')).sort();

  const { rows } = await pool.query<{ name: string }>('SELECT name FROM schema_migrations');
  const alreadyApplied = new Set(rows.map((row) => row.name));
  const pending = files.filter((file) => !alreadyApplied.has(file));

  for (const file of pending) {
    const sql = await readFile(path.join(migrationsDir, file), 'utf8');
    await applyInTransaction(pool, file, sql);
  }

  return pending;
}

// The file and its schema_migrations record commit together, so a failed
// migration is never recorded and a recorded one is never half-applied.
async function applyInTransaction(pool: pg.Pool, file: string, sql: string): Promise<void> {
  try {
    await inTransaction(pool, async (client) => {
      await client.query(sql);
      await client.query('INSERT INTO schema_migrations (name) VALUES ($1)', [file]);
    });
  } catch (error) {
    // The database's own error travels as `cause`; Node prints it in full.
    throw new Error(`Migration ${file} failed`, { cause: error });
  }
}
