import { mkdir, readdir, rm, stat } from 'node:fs/promises';
import { join } from 'node:path';
import type { BackupStatus } from '../../shared/backup.ts';
import type { LogEvent } from '../auth/routes.ts';
import type { Database } from '../db/database.ts';
import { writeBackup } from './archive.ts';

const daysKept = 14;
const monthsKept = 6;
const pattern = /^todo-(\d{4}-\d{2})-\d{2}\.tar\.gz\.age$/;
const partPattern = /^todo-\d{4}-\d{2}-\d{2}\.tar\.gz\.age\.part$/;

const fileName = (now: Date) => `todo-${now.toISOString().slice(0, 10)}.tar.gz.age`;

/** Newest first, ignoring everything that is not a backup. */
const backupsIn = (names: string[]) =>
  names
    .filter((name) => pattern.test(name))
    .toSorted()
    .toReversed();

/** Everything except the newest 14 backups and the last one of each of the newest 6 months. */
export function outdatedBackups(names: string[]): string[] {
  const backups = backupsIn(names);
  const lastOfMonth = new Map<string, string>();
  for (const name of backups) {
    const month = pattern.exec(name)?.[1] ?? '';
    if (!lastOfMonth.has(month)) lastOfMonth.set(month, name);
  }
  const kept = new Set([
    ...backups.slice(0, daysKept),
    ...[...lastOfMonth.values()].slice(0, monthsKept),
  ]);
  return backups.filter((name) => !kept.has(name));
}

type Options = {
  db: Database;
  databasePath: string;
  directory: string;
  /** Public key. The matching private key must not be on this device. */
  recipient?: string | undefined;
  logEvent: LogEvent;
  logError: (errorId: string, error: Error) => void;
};

export type BackupJob = ReturnType<typeof createBackupJob>;

export function createBackupJob(options: Options) {
  const { db, databasePath, directory, recipient, logEvent, logError } = options;
  let running: Promise<void> | undefined;
  let failed = false;

  async function backUp(key: string) {
    try {
      await mkdir(directory, { recursive: true });
      // What an interrupted or failed backup left behind would otherwise stay forever.
      const unfinished = (await readdir(directory)).filter((name) => partPattern.test(name));
      await Promise.all(unfinished.map((name) => rm(join(directory, name), { force: true })));
      const target = join(directory, fileName(new Date()));
      await writeBackup({ db, databasePath, recipient: key, target });
      const outdated = outdatedBackups(await readdir(directory));
      await Promise.all(outdated.map((name) => rm(join(directory, name))));
      failed = false;
      logEvent('backup.created');
    } catch (error) {
      failed = true;
      logError('backup', error instanceof Error ? error : new Error(String(error)));
    }
  }

  /** Two calls at the same time share one backup. */
  async function run() {
    if (!recipient) return;
    running ??= backUp(recipient).finally(() => {
      running = undefined;
    });
    await running;
  }

  const existing = async () => backupsIn(await readdir(directory).catch(() => []));

  return {
    run,
    /** Meant to be called often: a missed or failed backup is made up for soon. */
    async runIfDue() {
      if ((await existing()).includes(fileName(new Date()))) return;
      await run();
    },
    async status(): Promise<BackupStatus> {
      if (!recipient) return { state: 'off', lastBackupAt: null };
      const [newest] = await existing();
      const lastBackupAt = newest
        ? (await stat(join(directory, newest))).mtime.toISOString()
        : null;
      return { state: failed ? 'failed' : 'ok', lastBackupAt };
    },
  };
}
