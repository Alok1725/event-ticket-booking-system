import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import type pg from 'pg';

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

// A transaction only spans one connection, so this takes a dedicated client
// from the pool instead of using pool.query, which may pick a different
// connection for each statement.
async function applyInTransaction(pool: pg.Pool, file: string, sql: string): Promise<void> {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query(sql);
    await client.query('INSERT INTO schema_migrations (name) VALUES ($1)', [file]);
    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK');
    const reason = error instanceof Error ? error.message : String(error);
    throw new Error(`Migration ${file} failed: ${reason}`, { cause: error });
  } finally {
    client.release();
  }
}
