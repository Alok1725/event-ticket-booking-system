// CLI: applies pending migrations to the database in DATABASE_URL.
// npm runs scripts from the server/ folder, so "migrations" resolves there.
import path from 'node:path';
import pg from 'pg';
import { migrate } from '../src/shared/db/migrator.js';

const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  console.error('DATABASE_URL is not set.');
  process.exit(1);
}

const pool = new pg.Pool({ connectionString });
try {
  const applied = await migrate(pool, path.resolve('migrations'));
  console.log(applied.length > 0 ? `Applied: ${applied.join(', ')}` : 'Database is up to date.');
} finally {
  await pool.end();
}
