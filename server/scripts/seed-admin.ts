// CLI: creates or updates the admin account from ADMIN_* environment variables.
import pg from 'pg';
import { BcryptPasswordHasher } from '../src/auth/password-hasher.js';
import { seedAdmin } from '../src/auth/seed-admin.js';
import { PgUserRepository } from '../src/auth/user.repository.js';
import { loadConfig } from '../src/config.js';

const { ADMIN_NAME, ADMIN_EMAIL, ADMIN_PASSWORD } = process.env;
if (!ADMIN_EMAIL || !ADMIN_PASSWORD) {
  console.error('Set ADMIN_EMAIL and ADMIN_PASSWORD (and optionally ADMIN_NAME).');
  process.exit(1);
}

const config = loadConfig(process.env);
const pool = new pg.Pool({ connectionString: config.databaseUrl });
try {
  const admin = await seedAdmin(
    new PgUserRepository(pool),
    new BcryptPasswordHasher(config.auth.bcryptRounds),
    { name: ADMIN_NAME ?? 'Administrator', email: ADMIN_EMAIL, password: ADMIN_PASSWORD },
  );
  console.log(`Admin account ready: ${admin.email}`);
} finally {
  await pool.end();
}
