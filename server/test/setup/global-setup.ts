import path from 'node:path';
import pg from 'pg';
import { migrate } from '../../src/shared/db/migrator.js';
import { testDatabaseUrl } from './test-database.js';

/**
 * Runs once before the whole test run: rebuilds the test database from the
 * migration files, so the schema under test is always exactly what the repo
 * contains and every run also exercises the full migration chain.
 */
export async function setup(): Promise<void> {
  const pool = new pg.Pool({ connectionString: testDatabaseUrl() });
  try {
    await pool.query('DROP SCHEMA public CASCADE; CREATE SCHEMA public;');
    await migrate(pool, path.resolve('migrations'));
  } finally {
    await pool.end();
  }
}
