import { Logger } from '@nestjs/common';
import { Pool } from 'pg';
import * as fs from 'fs';
import * as path from 'path';
import * as crypto from 'crypto';

const MIGRATIONS_DIR = path.join(__dirname, 'migrations');
const MIGRATION_PATTERN = /^V(\d+)__(.+)\.sql$/;

interface MigrationFile {
  version: number;
  description: string;
  filename: string;
  sql: string;
  checksum: string;
}

export async function runMigrations(pool: Pool): Promise<void> {
  const logger = new Logger('MigrationRunner');

  await pool.query(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      version INTEGER PRIMARY KEY,
      description VARCHAR(255) NOT NULL,
      filename VARCHAR(255) NOT NULL,
      checksum VARCHAR(64) NOT NULL,
      applied_at TIMESTAMP DEFAULT NOW() NOT NULL
    );
  `);

  const migrations = loadMigrationFiles();
  if (migrations.length === 0) {
    logger.log('No migration files found');
    return;
  }

  const { rows: applied } = await pool.query<{ version: number; checksum: string }>(
    'SELECT version, checksum FROM schema_migrations ORDER BY version'
  );
  const appliedMap = new Map(applied.map((r) => [r.version, r.checksum]));

  for (const migration of migrations) {
    const existingChecksum = appliedMap.get(migration.version);

    if (existingChecksum) {
      if (existingChecksum !== migration.checksum) {
        throw new Error(
          `Migration V${migration.version}__${migration.description} checksum mismatch. ` +
          `Expected ${existingChecksum}, got ${migration.checksum}. ` +
          `Migrations must not be modified after being applied.`
        );
      }
      continue;
    }

    logger.log(`Applying migration: ${migration.filename}`);
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      await client.query(migration.sql);
      await client.query(
        'INSERT INTO schema_migrations (version, description, filename, checksum) VALUES ($1, $2, $3, $4)',
        [migration.version, migration.description, migration.filename, migration.checksum]
      );
      await client.query('COMMIT');
      logger.log(`Applied migration: ${migration.filename}`);
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  }

  logger.log(`Schema is up to date (${migrations.length} migration(s))`);
}

function loadMigrationFiles(): MigrationFile[] {
  if (!fs.existsSync(MIGRATIONS_DIR)) {
    return [];
  }

  return fs
    .readdirSync(MIGRATIONS_DIR)
    .filter((f) => MIGRATION_PATTERN.test(f))
    .map((filename) => {
      const match = filename.match(MIGRATION_PATTERN)!;
      const sql = fs.readFileSync(path.join(MIGRATIONS_DIR, filename), 'utf-8');
      return {
        version: parseInt(match[1], 10),
        description: match[2],
        filename,
        sql,
        checksum: crypto.createHash('sha256').update(sql).digest('hex'),
      };
    })
    .sort((a, b) => a.version - b.version);
}
