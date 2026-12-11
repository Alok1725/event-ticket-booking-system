// Process entry point: builds the real app and starts listening. Kept tiny and
// excluded from coverage; all behaviour lives in createApp, which tests use.
import pg from 'pg';
import { createApp } from './create-app.js';
import { loadConfig } from './config.js';
import { systemClock } from './shared/clock.js';

const config = loadConfig(process.env);
const pool = new pg.Pool({ connectionString: config.databaseUrl });

createApp({
  pool,
  auth: config.auth,
  clock: systemClock,
  clientOrigin: config.clientOrigin,
}).listen(config.port, () => {
  console.log(`API listening on http://localhost:${String(config.port)}`);
});
