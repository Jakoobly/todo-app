import { execFile } from 'node:child_process';
import { constants, createReadStream, createWriteStream } from 'node:fs';
import { access, copyFile, link, lstat, mkdir, readdir, rename, rm } from 'node:fs/promises';
import { basename, dirname, join } from 'node:path';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import type { ReadableStream } from 'node:stream/web';
import { promisify } from 'node:util';
import { Decrypter, Encrypter } from 'age-encryption';
import SqliteDatabase from 'better-sqlite3';
import { attachmentsDirectory, isAttachmentFile } from '../attachments/files.ts';
import type { Database } from '../db/database.ts';

// A backup is a gzipped tar archive in the age format. Without this app it opens with:
// age --decrypt --identity key.txt backup.tar.gz.age | tar -xz

const run = promisify(execFile);
const databaseName = 'todo.db';
const secretName = 'auth-secret';
const attachmentsName = 'attachments';

const exists = (path: string) =>
  access(path, constants.F_OK).then(
    () => true,
    () => false,
  );

/** Runs an action with an empty private directory for unencrypted files, and removes it after. */
async function withStaging<T>(path: string, action: (path: string) => Promise<T>): Promise<T> {
  // A crash may have left the directory behind.
  await rm(path, { recursive: true, force: true });
  await mkdir(path, { mode: 0o700 });
  try {
    return await action(path);
  } finally {
    await rm(path, { recursive: true, force: true });
  }
}

type WriteOptions = { db: Database; databasePath: string; recipient: string; target: string };

/** Writes the database, the key file and the attachments next to it into one encrypted file. */
export async function writeBackup({ db, databasePath, recipient, target }: WriteOptions) {
  const encrypter = new Encrypter();
  encrypter.addRecipient(recipient);

  await withStaging(join(dirname(databasePath), '.backup-staging'), async (staging) => {
    const content = join(staging, 'content');
    await mkdir(content);
    // Copying the live file could catch a half-written state; SQLite's own backup cannot.
    await db.$client.backup(join(content, databaseName));
    const secret = join(dirname(databasePath), secretName);
    if (await exists(secret)) await copyFile(secret, join(content, secretName));
    // After the database, so that every attachment it names is already there.
    await linkFiles(attachmentsDirectory(databasePath), join(content, attachmentsName));

    const archive = join(staging, 'archive.tar.gz');
    await run('tar', ['-czf', archive, '-C', content, '.']);

    // Only a complete file gets its final name.
    const partial = `${target}.part`;
    await transform(archive, partial, (input) => encrypter.encrypt(input));
    await rename(partial, target);
  });
}

/** Gives every attachment a second name in the staging directory instead of copying it. */
async function linkFiles(from: string, to: string) {
  await mkdir(to);
  const names = (await exists(from)) ? (await readdir(from)).filter(isAttachmentFile) : [];
  for (const name of names) {
    // oxlint-disable-next-line no-await-in-loop -- thousands at once would open too many files
    await link(join(from, name), join(to, name)).catch(async (error: NodeJS.ErrnoException) => {
      // Deleted by someone in the meantime.
      if (error.code === 'ENOENT') return;
      // Some file systems have no links.
      await copyFile(join(from, name), join(to, name));
    });
  }
}

type RestoreOptions = { file: string; identity: string; databasePath: string };

/** Restores into an empty place. Never replaces an existing database. */
export async function restoreBackup({ file, identity, databasePath }: RestoreOptions) {
  if (!(await isFile(file))) throw new Error(`Die Datei ${file} gibt es nicht.`);
  const directory = dirname(databasePath);
  const secretPath = join(directory, secretName);
  const attachments = attachmentsDirectory(databasePath);
  const targets = [
    databasePath,
    `${databasePath}-wal`,
    `${databasePath}-shm`,
    secretPath,
    attachments,
  ];
  const found = await Promise.all(targets.map(exists));
  const blocking = targets.filter((_, index) => found[index]);
  if (blocking.length > 0) {
    const names = blocking.map((path) => basename(path)).join(', ');
    throw new Error(
      `Hier liegen schon Daten (${names}). Verschiebe sie zuerst an einen anderen Ort.`,
    );
  }

  const decrypter = new Decrypter();
  try {
    decrypter.addIdentity(identity);
  } catch {
    throw new Error('Das ist kein gültiger Schlüssel. Er beginnt mit AGE-SECRET-KEY-1.');
  }

  await mkdir(directory, { recursive: true });
  return withStaging(join(directory, '.restore-staging'), async (staging) => {
    const archive = join(staging, 'archive.tar.gz');
    await transform(file, archive, (input) => decrypter.decrypt(input)).catch((error: unknown) => {
      const message = 'Der Schlüssel passt nicht oder die Datei ist beschädigt.';
      throw new Error(message, { cause: error });
    });
    const content = join(staging, 'content');
    await mkdir(content);
    await run('tar', ['-xzf', archive, '-C', content]);

    const database = join(content, databaseName);
    const secret = join(content, secretName);
    if (!(await isFile(database))) throw new Error('Die Sicherung enthält keine Datenbank.');
    checkDatabase(database);

    const hasSecret = await isFile(secret);
    if (hasSecret) await rename(secret, secretPath);
    await moveFiles(join(content, attachmentsName), attachments);
    await rename(database, databasePath);
    return { hasSecret };
  });
}

/** Only takes what the app itself would have written. Backups from before Sprint 2 have none. */
async function moveFiles(from: string, to: string) {
  if (!(await isDirectory(from))) return;
  const names = (await readdir(from)).filter(isAttachmentFile);
  const regular = await Promise.all(names.map((name) => isFile(join(from, name))));
  await mkdir(to, { mode: 0o700 });
  await Promise.all(
    names
      .filter((_, index) => regular[index])
      .map((name) => rename(join(from, name), join(to, name))),
  );
}

type Bytes = globalThis.ReadableStream<Uint8Array>;

async function transform(from: string, to: string, change: (input: Bytes) => Promise<Bytes>) {
  // Node and the browser declare the same streams with slightly different types.
  const output = await change(Readable.toWeb(createReadStream(from)) as unknown as Bytes);
  await pipeline(
    Readable.fromWeb(output as unknown as ReadableStream),
    createWriteStream(to, { mode: 0o600 }),
  );
}

const isFile = (path: string) =>
  lstat(path).then(
    (entry) => entry.isFile(),
    () => false,
  );

const isDirectory = (path: string) =>
  lstat(path).then(
    (entry) => entry.isDirectory(),
    () => false,
  );

function checkDatabase(path: string) {
  const client = new SqliteDatabase(path, { readonly: true });
  try {
    const intact = client.pragma('integrity_check', { simple: true }) === 'ok';
    if (!intact || (client.pragma('foreign_key_check') as unknown[]).length > 0) {
      throw new Error('Die Datenbank in der Sicherung ist beschädigt. Nimm eine ältere.');
    }
  } finally {
    client.close();
  }
}
