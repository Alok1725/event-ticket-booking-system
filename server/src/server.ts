// Process entry point: builds the real app and starts listening. Kept tiny and
// excluded from coverage; all behaviour lives in createApp, which tests use.
import pg from 'pg';
import { createApp } from './app.js';

function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(`${name} is not set`);
  }
  return value;
}

const port = Number(process.env.PORT ?? 3000);
const pool = new pg.Pool({ connectionString: requireEnv('DATABASE_URL') });

const app = createApp({
  pool,
  auth: {
    jwtSecret: requireEnv('JWT_SECRET'),
    tokenTtlSeconds: 8 * 60 * 60,
    bcryptRounds: 12,
  },
});

app.listen(port, () => {
  console.log(`API listening on http://localhost:${String(port)}`);
});
