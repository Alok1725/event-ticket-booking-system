import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import pg from 'pg';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { migrate } from '../../../src/shared/db/migrator.js';
import { testDatabaseUrl } from '../../setup/test-database.js';

// Each test runs in its own throwaway schema, so the probe tables and the
// schema_migrations table created here never touch the real test tables.
const SCHEMA = 'migrator_test';

describe('migrate', () => {
  let pool: pg.Pool;
  let migrationsDir: string;

  beforeEach(async () => {
    const setup = new pg.Client({ connectionString: testDatabaseUrl() });
    await setup.connect();
    await setup.query(`DROP SCHEMA IF EXISTS ${SCHEMA} CASCADE; CREATE SCHEMA ${SCHEMA};`);
    await setup.end();

    pool = new pg.Pool({
      connectionString: testDatabaseUrl(),
      options: `-c search_path=${SCHEMA}`,
    });
    migrationsDir = await mkdtemp(path.join(tmpdir(), 'migrations-'));
  });

  afterEach(async () => {
    await pool.query(`DROP SCHEMA ${SCHEMA} CASCADE`);
    await pool.end();
    await rm(migrationsDir, { recursive: true, force: true });
  });

  async function writeMigration(name: string, sql: string): Promise<void> {
    await writeFile(path.join(migrationsDir, name), sql);
  }

  async function columnsOf(table: string): Promise<string[]> {
    const result = await pool.query<{ column_name: string }>(
      `SELECT column_name FROM information_schema.columns
       WHERE table_schema = $1 AND table_name = $2 ORDER BY ordinal_position`,
      [SCHEMA, table],
    );
    return result.rows.map((row) => row.column_name);
  }

  async function recordedMigrations(): Promise<string[]> {
    const result = await pool.query<{ name: string }>(
      'SELECT name FROM schema_migrations ORDER BY name',
    );
    return result.rows.map((row) => row.name);
  }

  it('applies every .sql file in filename order and records each one', async () => {
    // Written out of order on purpose: 002 depends on 001.
    await writeMigration('002_add_label.sql', 'ALTER TABLE probe ADD COLUMN label text;');
    await writeMigration('001_create_probe.sql', 'CREATE TABLE probe (id integer);');
    await writeMigration('README.md', 'not a migration');

    const applied = await migrate(pool, migrationsDir);

    expect(applied).toEqual(['001_create_probe.sql', '002_add_label.sql']);
    expect(await columnsOf('probe')).toEqual(['id', 'label']);
    expect(await recordedMigrations()).toEqual(['001_create_probe.sql', '002_add_label.sql']);
  });

  it('skips migrations that were already applied and applies only new ones', async () => {
    await writeMigration('001_create_probe.sql', 'CREATE TABLE probe (id integer);');
    await migrate(pool, migrationsDir);

    // Re-running 001 would fail with "relation probe already exists".
    expect(await migrate(pool, migrationsDir)).toEqual([]);

    await writeMigration('002_add_label.sql', 'ALTER TABLE probe ADD COLUMN label text;');
    expect(await migrate(pool, migrationsDir)).toEqual(['002_add_label.sql']);
    expect(await recordedMigrations()).toEqual(['001_create_probe.sql', '002_add_label.sql']);
  });

  it('rolls back a failing migration completely, does not record it, and names the file', async () => {
    await writeMigration('001_create_probe.sql', 'CREATE TABLE probe (id integer);');
    await writeMigration(
      '002_broken.sql',
      'CREATE TABLE half_done (id integer); SELECT * FROM no_such_table;',
    );

    await expect(migrate(pool, migrationsDir)).rejects.toThrow(/002_broken\.sql/);

    expect(await columnsOf('half_done')).toEqual([]);
    expect(await recordedMigrations()).toEqual(['001_create_probe.sql']);
  });

  it('applies and records a file in one transaction, so one never happens without the other', async () => {
    // Contrived on purpose: the file itself succeeds, but recording it then
    // fails on a duplicate name. Without a shared transaction, "orphan" would
    // stay behind while the file is not recorded, and the next run would
    // try to apply it again.
    await writeMigration(
      '001_self_recording.sql',
      `CREATE TABLE orphan (id integer);
       INSERT INTO schema_migrations (name) VALUES ('001_self_recording.sql');`,
    );

    await expect(migrate(pool, migrationsDir)).rejects.toThrow(/001_self_recording\.sql/);

    expect(await columnsOf('orphan')).toEqual([]);
    expect(await recordedMigrations()).toEqual([]);
  });
});
