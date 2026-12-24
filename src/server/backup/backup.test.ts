import { randomUUID } from 'node:crypto';
import { mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { generateX25519Identity, identityToRecipient } from 'age-encryption';
import { describe, expect, it, onTestFinished, vi } from 'vitest';
import { attachmentsDirectory, createAttachmentFiles } from '../attachments/files.ts';
import { openDatabase } from '../db/database.ts';
import { lists, tasks, users } from '../db/schema.ts';
import { temporaryDatabasePath } from '../testing/database.ts';
import { restoreBackup } from './archive.ts';
import { createBackupJob, outdatedBackups } from './job.ts';

const identity = await generateX25519Identity();
const recipient = await identityToRecipient(identity);

function open(path: string) {
  const db = openDatabase(path);
  onTestFinished(() => {
    db.$client.close();
  });
  return db;
}

function setup(key: string | undefined = recipient) {
  const databasePath = temporaryDatabasePath();
  const directory = join(dirname(databasePath), 'backups');
  const db = open(databasePath);
  const logError = vi.fn();
  const job = createBackupJob({
    db,
    databasePath,
    directory,
    recipient: key,
    logEvent: vi.fn(),
    logError,
  });
  const newest = () => join(directory, readdirSync(directory).toSorted().at(-1) ?? '');
  return { db, databasePath, directory, job, logError, newest };
}

function fill(db: ReturnType<typeof open>) {
  const user = db
    .insert(users)
    .values({ name: 'Alex', email: 'alex@example.org' })
    .returning()
    .get();
  const list = db.insert(lists).values({ ownerId: user.id, name: 'Aufgaben' }).returning().get();
  db.insert(tasks).values({ listId: list.id, title: 'Geheime Überraschung' }).run();
}

const contentOf = (db: ReturnType<typeof open>) =>
  [users, lists, tasks].map((table) => db.select().from(table).all());

describe('backup', () => {
  it('restores everything on an empty system', async () => {
    const { db, databasePath, job, newest } = setup();
    fill(db);
    writeFileSync(join(dirname(databasePath), 'auth-secret'), 'a-secret-for-tests');
    const id = randomUUID();
    const files = createAttachmentFiles(attachmentsDirectory(databasePath));
    await files.save(id, Buffer.from('Bild'), Buffer.from('Vorschau'));
    await job.run();
    expect(readdirSync(dirname(databasePath))).not.toContain('.backup-staging');
    // The backup only borrowed the files.
    expect((await files.read(id, 'image')).toString()).toBe('Bild');

    const restoredPath = temporaryDatabasePath();
    const restored = await restoreBackup({
      file: newest(),
      identity,
      databasePath: restoredPath,
    });
    expect(restored).toEqual({ hasSecret: true });
    expect(contentOf(open(restoredPath))).toEqual(contentOf(db));
    expect(readFileSync(join(dirname(restoredPath), 'auth-secret'), 'utf8')).toBe(
      'a-secret-for-tests',
    );
    expect(readdirSync(dirname(restoredPath))).not.toContain('.restore-staging');
    const restoredFiles = createAttachmentFiles(attachmentsDirectory(restoredPath));
    expect((await restoredFiles.read(id, 'image')).toString()).toBe('Bild');
    expect((await restoredFiles.read(id, 'preview')).toString()).toBe('Vorschau');
  });

  it('cannot be read without the key', async () => {
    const { db, job, newest } = setup();
    fill(db);
    await job.run();
    const file = newest();
    const bytes = readFileSync(file);
    expect(bytes.subarray(0, 21).toString()).toBe('age-encryption.org/v1');
    expect(bytes.includes('SQLite')).toBe(false);

    const databasePath = temporaryDatabasePath();
    const wrongKey = await generateX25519Identity();
    await expect(restoreBackup({ file, identity: wrongKey, databasePath })).rejects.toThrow(
      'passt nicht',
    );
    bytes[bytes.length - 20] = (bytes[bytes.length - 20] ?? 0) ^ 1;
    writeFileSync(file, bytes);
    await expect(restoreBackup({ file, identity, databasePath })).rejects.toThrow('beschädigt');
    expect(readdirSync(dirname(databasePath))).toEqual([]);
  });

  it('never overwrites existing data when restoring', async () => {
    const { db, databasePath, job, newest } = setup();
    fill(db);
    await job.run();
    await expect(restoreBackup({ file: newest(), identity, databasePath })).rejects.toThrow(
      'Hier liegen schon Daten',
    );
    expect(db.select().from(tasks).all()).toHaveLength(1);

    // Pictures alone are data, too.
    const other = temporaryDatabasePath();
    mkdirSync(attachmentsDirectory(other), { recursive: true });
    await expect(restoreBackup({ file: newest(), identity, databasePath: other })).rejects.toThrow(
      '(attachments)',
    );
  });

  it('runs once a day and shares a run that is still going', async () => {
    const { directory, job } = setup();
    expect(await job.status()).toEqual({ state: 'ok', lastBackupAt: null });
    await Promise.all([job.run(), job.run()]);
    const first = await job.status();
    expect(first.lastBackupAt).not.toBeNull();
    await job.runIfDue();
    expect(await job.status()).toEqual(first);
    expect(readdirSync(directory)).toHaveLength(1);
  });

  it('reports a failure until a backup succeeds', async () => {
    const { databasePath, directory, job, logError } = setup();
    // A file in place of the folder, like a drive that is not available.
    writeFileSync(directory, '');
    await job.runIfDue();
    expect(await job.status()).toEqual({ state: 'failed', lastBackupAt: null });
    expect(logError).toHaveBeenCalledOnce();

    rmSync(directory);
    await job.runIfDue();
    expect((await job.status()).state).toBe('ok');
    expect(readdirSync(dirname(databasePath))).not.toContain('.backup-staging');
  });

  it('is off without a key', async () => {
    const databasePath = temporaryDatabasePath();
    const directory = join(dirname(databasePath), 'backups');
    const job = createBackupJob({
      db: open(databasePath),
      databasePath,
      directory,
      logEvent: vi.fn(),
      logError: vi.fn(),
    });
    await job.runIfDue();
    expect(await job.status()).toEqual({ state: 'off', lastBackupAt: null });
    expect(readdirSync(dirname(databasePath))).not.toContain('backups');
  });
});

const daily = (from: string, days: number) =>
  Array.from({ length: days }, (_, index) => {
    const date = new Date(Date.parse(from) + index * 24 * 60 * 60_000);
    return `todo-${date.toISOString().slice(0, 10)}.tar.gz.age`;
  });

describe('outdatedBackups', () => {
  it('keeps 14 days and the last backup of 6 months', () => {
    const names = daily('2026-01-01', 365);
    const outdated = new Set(outdatedBackups(names));
    const kept = names.filter((name) => !outdated.has(name));
    expect(kept.slice(0, 5).map((name) => name.slice(5, 15))).toEqual([
      '2026-07-31',
      '2026-08-31',
      '2026-09-30',
      '2026-10-31',
      '2026-11-30',
    ]);
    // The last day of December is both one of the 14 days and the sixth month.
    expect(kept).toHaveLength(5 + 14);
  });

  it('leaves other files alone', () => {
    const names = [...daily('2026-01-01', 200), 'urlaub.jpg', 'todo-2020-01-01.tar.gz.age.part'];
    const outdated = outdatedBackups(names);
    expect(outdated).not.toContain('urlaub.jpg');
    expect(outdated).not.toContain('todo-2020-01-01.tar.gz.age.part');
  });
});
