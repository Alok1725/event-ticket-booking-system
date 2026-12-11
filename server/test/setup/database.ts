import pg from 'pg';
import { testDatabaseUrl } from './test-database.js';

export function createTestPool(): pg.Pool {
  return new pg.Pool({ connectionString: testDatabaseUrl() });
}

/**
 * Empties every application table so each test starts from a clean slate.
 * The table list is read from the catalog, so new tables are covered
 * automatically; schema_migrations is kept.
 */
export async function resetDatabase(pool: pg.Pool): Promise<void> {
  const { rows } = await pool.query<{ tables: string | null }>(`
    SELECT string_agg(format('%I', tablename), ', ') AS tables
    FROM pg_tables
    WHERE schemaname = 'public' AND tablename <> 'schema_migrations'`);
  const tables = rows[0]?.tables;
  if (tables) {
    await pool.query(`TRUNCATE ${tables} RESTART IDENTITY CASCADE`);
  }
}
