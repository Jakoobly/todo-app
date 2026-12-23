import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { onTestFinished } from 'vitest';
import { openDatabase } from '../db/database.ts';

/** A path in a fresh directory that disappears after the current test. */
export function temporaryDatabasePath(): string {
  const directory = mkdtempSync(join(tmpdir(), 'todo-db-'));
  onTestFinished(() => rmSync(directory, { recursive: true, force: true }));
  return join(directory, 'nested', 'todo.db');
}

/** A migrated, empty database that belongs to the current test only. */
export function createTestDatabase() {
  const db = openDatabase(temporaryDatabasePath());
  onTestFinished(() => {
    db.$client.close();
  });
  return db;
}
