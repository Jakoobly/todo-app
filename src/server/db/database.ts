import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import SqliteDatabase from 'better-sqlite3';
import { type BetterSQLite3Database, drizzle } from 'drizzle-orm/better-sqlite3';
import { migrate } from 'drizzle-orm/better-sqlite3/migrator';
import { foldText } from './fold.ts';
import * as schema from './schema.ts';

const defaultMigrationsFolder = fileURLToPath(new URL('../../../drizzle', import.meta.url));

export type Database = BetterSQLite3Database<typeof schema> & {
  $client: SqliteDatabase.Database;
};

export type Transaction = Parameters<Parameters<Database['transaction']>[0]>[0];

export class MigrationError extends Error {
  override name = 'MigrationError';
}

/** Opens the database and brings its schema up to date. Throws if a migration fails. */
export function openDatabase(path: string, migrationsFolder = defaultMigrationsFolder): Database {
  mkdirSync(dirname(path), { recursive: true });
  const client = new SqliteDatabase(path);
  try {
    client.pragma('journal_mode = WAL');
    client.pragma('busy_timeout = 5000');
    client.function('fold', { deterministic: true }, (text) => foldText(String(text)));
    const db = drizzle({ client, schema, casing: 'snake_case' });
    runMigrations(db, migrationsFolder);
    client.pragma('foreign_keys = ON');
    return db;
  } catch (error) {
    client.close();
    throw error;
  }
}

function runMigrations(db: Database, migrationsFolder: string) {
  // SQLite rebuilds a table to change it. With foreign keys on, that would delete dependent rows,
  // and the setting cannot be changed inside the transaction that Drizzle opens.
  db.$client.pragma('foreign_keys = OFF');
  try {
    migrate(db, { migrationsFolder });
  } catch (error) {
    throw new MigrationError('Database migration failed. No change was applied.', { cause: error });
  }
  const violations = db.$client.pragma('foreign_key_check') as unknown[];
  if (violations.length > 0) {
    throw new MigrationError(
      `Database migration left ${violations.length} broken references. Restore the last backup.`,
    );
  }
}
