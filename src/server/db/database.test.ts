import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { eq } from 'drizzle-orm';
import { describe, expect, it, onTestFinished } from 'vitest';
import { createTestDatabase, temporaryDatabasePath } from '../testing/database.ts';
import { MigrationError, openDatabase } from './database.ts';
import { lists, tasks, users } from './schema.ts';

const migrations = fileURLToPath(new URL('../../../drizzle', import.meta.url));

function addUserWithTask(db: ReturnType<typeof openDatabase>) {
  const user = db
    .insert(users)
    .values({ name: 'Alex Beispiel', email: 'alex@example.org' })
    .returning()
    .get();
  const list = db.insert(lists).values({ ownerId: user.id, name: 'Aufgaben' }).returning().get();
  const task = db
    .insert(tasks)
    .values({ listId: list.id, title: 'Blumen gießen' })
    .returning()
    .get();
  return { user, list, task };
}

const snapshot = (db: ReturnType<typeof openDatabase>) => ({
  schema: db.$client.prepare('select type, name, sql from sqlite_schema order by name').all(),
  applied: db.$client.prepare('select * from __drizzle_migrations').all(),
});

/** Copies the real migrations and appends one more. */
function migrationsWith(statement: string): string {
  const folder = mkdtempSync(join(tmpdir(), 'todo-migrations-'));
  onTestFinished(() => rmSync(folder, { recursive: true, force: true }));
  cpSync(migrations, folder, { recursive: true });
  mkdirSync(join(folder, 'meta'), { recursive: true });
  const journalPath = join(folder, 'meta', '_journal.json');
  const journal = JSON.parse(readFileSync(journalPath, 'utf8'));
  const last = journal.entries.at(-1);
  journal.entries.push({ ...last, idx: last.idx + 1, when: last.when + 1, tag: '9999_extra' });
  writeFileSync(journalPath, JSON.stringify(journal));
  writeFileSync(join(folder, '9999_extra.sql'), statement);
  return folder;
}

describe('openDatabase', () => {
  it('creates the schema in an empty file and changes nothing on the second start', () => {
    const path = temporaryDatabasePath();
    const first = openDatabase(path);
    const { task } = addUserWithTask(first);
    const before = snapshot(first);
    first.$client.close();

    const second = openDatabase(path);
    onTestFinished(() => {
      second.$client.close();
    });
    expect(snapshot(second)).toEqual(before);
    expect(second.select().from(tasks).all()).toEqual([task]);
  });

  it('applies a new migration to an existing database', () => {
    const path = temporaryDatabasePath();
    const first = openDatabase(path);
    addUserWithTask(first);
    first.$client.close();

    const second = openDatabase(path, migrationsWith('ALTER TABLE tasks ADD note text;'));
    onTestFinished(() => {
      second.$client.close();
    });
    expect(second.$client.prepare('select title, note from tasks').all()).toEqual([
      { title: 'Blumen gießen', note: null },
    ]);
  });

  it('rolls a failed migration back completely', () => {
    const path = temporaryDatabasePath();
    const first = openDatabase(path);
    const { task } = addUserWithTask(first);
    first.$client.close();

    const broken = migrationsWith(
      'DELETE FROM tasks;\n--> statement-breakpoint\nINSERT INTO missing VALUES (1);',
    );
    expect(() => openDatabase(path, broken)).toThrow(MigrationError);

    const reopened = openDatabase(path);
    onTestFinished(() => {
      reopened.$client.close();
    });
    expect(reopened.select().from(tasks).all()).toEqual([task]);
  });

  it('rejects a migration that leaves broken references', () => {
    const path = temporaryDatabasePath();
    const first = openDatabase(path);
    addUserWithTask(first);
    first.$client.close();

    expect(() => openDatabase(path, migrationsWith('DELETE FROM lists;'))).toThrow(MigrationError);
  });

  it('uses WAL and enforces foreign keys', () => {
    const db = createTestDatabase();
    expect(db.$client.pragma('journal_mode', { simple: true })).toBe('wal');
    expect(() =>
      db.insert(lists).values({ ownerId: 'unknown', name: 'Fremde Liste' }).run(),
    ).toThrow(expect.objectContaining({ message: expect.stringMatching(/lists|FOREIGN KEY/) }));
    expect(db.select().from(lists).all()).toEqual([]);

    const { user } = addUserWithTask(db);
    db.delete(users).where(eq(users.id, user.id)).run();
    expect(db.select().from(tasks).all()).toEqual([]);
  });

  it('rejects a due time without a date', () => {
    const db = createTestDatabase();
    const { list } = addUserWithTask(db);
    expect(() =>
      db.insert(tasks).values({ listId: list.id, title: 'Unklar', dueTime: '18:00' }).run(),
    ).toThrow();
  });
});
