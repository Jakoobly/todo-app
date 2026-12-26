import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { eq } from 'drizzle-orm';
import { describe, expect, it, onTestFinished } from 'vitest';
import { createTestDatabase, temporaryDatabasePath } from '../testing/database.ts';
import { MigrationError, openDatabase } from './database.ts';
import { attachments, lists, tasks, users } from './schema.ts';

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

type Journal = { entries: { idx: number; when: number; tag: string }[] };

/** Copies the real migrations with a changed list of steps. */
function copyMigrations(change: (journal: Journal) => void): string {
  const folder = mkdtempSync(join(tmpdir(), 'todo-migrations-'));
  onTestFinished(() => rmSync(folder, { recursive: true, force: true }));
  cpSync(migrations, folder, { recursive: true });
  const journalPath = join(folder, 'meta', '_journal.json');
  const journal = JSON.parse(readFileSync(journalPath, 'utf8')) as Journal;
  change(journal);
  writeFileSync(journalPath, JSON.stringify(journal));
  return folder;
}

/** The real migrations plus one more. */
function migrationsWith(statement: string): string {
  const folder = copyMigrations(({ entries }) => {
    const last = entries.at(-1);
    if (last) entries.push({ ...last, idx: last.idx + 1, when: last.when + 1, tag: '9999_extra' });
  });
  writeFileSync(join(folder, '9999_extra.sql'), statement);
  return folder;
}

/** The state of an older version, up to and including the given step. */
const migrationsUntil = (tag: string) =>
  copyMigrations((journal) => {
    const end = journal.entries.findIndex((entry) => entry.tag === tag) + 1;
    journal.entries = journal.entries.slice(0, end);
  });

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

  it('gives accounts from before the lists their first list, but not removed ones', () => {
    const path = temporaryDatabasePath();
    const old = openDatabase(path, migrationsUntil('0002_people'));
    const insert = old.$client.prepare(
      'insert into users (id, name, email, removed_at, created_at, updated_at) values (?, ?, ?, ?, 0, 0)',
    );
    insert.run('1', 'Alex', 'alex@example.org', null);
    insert.run('2', 'Bea', 'bea@example.org', 1);
    old.$client.close();

    const db = openDatabase(path);
    onTestFinished(() => {
      db.$client.close();
    });
    expect(db.select().from(lists).all()).toMatchObject([{ ownerId: '1', name: 'Aufgaben' }]);
  });

  it('keeps existing tasks when their table is rebuilt', () => {
    const path = temporaryDatabasePath();
    const old = openDatabase(path, migrationsUntil('0002_people'));
    old.$client.exec(`
      insert into users (id, name, email, created_at, updated_at) values ('1', 'Alex', 'a@example.org', 0, 0);
      insert into lists (id, owner_id, name, created_at, updated_at) values ('l', '1', 'Garten', 0, 0);
      insert into tasks (id, list_id, title, due_date, due_time_zone, created_at, updated_at)
        values ('t', 'l', 'Rasen mähen', '2027-01-15', 'Europe/Berlin', 5, 6);
    `);
    old.$client.close();

    const db = openDatabase(path);
    onTestFinished(() => {
      db.$client.close();
    });
    expect(db.select().from(tasks).all()).toMatchObject([
      { id: 't', listId: 'l', title: 'Rasen mähen', dueDate: '2027-01-15', notes: '' },
    ]);
  });

  it('deletes pictures from before and keeps their task and its links', () => {
    const path = temporaryDatabasePath();
    const old = openDatabase(path, migrationsUntil('0015_attachments'));
    // Written out, because the schema in the code already knows later columns.
    old.$client.exec(`
      insert into users (id, name, email, created_at, updated_at)
        values ('u', 'Alex Beispiel', 'alex@example.org', 0, 0);
      insert into lists (id, owner_id, name, created_at, updated_at)
        values ('a', 'u', 'Aufgaben', 0, 0);
      insert into tasks (id, list_id, title, notes, created_at, updated_at)
        values ('t', 'a', 'Blumen gießen', 'Morgens', 0, 0);`);
    const insert = old.$client.prepare(
      'insert into attachments (id, task_id, kind, type, url, title, created_at) values (?, ?, ?, ?, ?, ?, 0)',
    );
    insert.run('p', 't', 'image', 'image/png', null, 'Beet.png');
    insert.run('l', 't', 'link', null, 'https://example.org/', 'Anleitung');
    old.$client.close();

    const db = openDatabase(path);
    onTestFinished(() => {
      db.$client.close();
    });
    expect(db.select().from(attachments).all()).toMatchObject([{ id: 'l', title: 'Anleitung' }]);
    expect(db.select().from(tasks).all()).toMatchObject([
      { id: 't', listId: 'a', title: 'Blumen gießen', notes: 'Morgens', statusBefore: null },
    ]);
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
