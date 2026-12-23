import { randomBytes } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

/** Reads the secret next to the database, or creates it on the first start. */
export function loadAuthSecret(databasePath: string): string {
  const path = join(dirname(databasePath), 'auth-secret');
  try {
    // "wx" fails if the file exists, so an existing secret is never replaced.
    writeFileSync(path, randomBytes(32).toString('base64url'), { mode: 0o600, flag: 'wx' });
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'EEXIST') throw error;
  }
  const secret = readFileSync(path, 'utf8').trim();
  if (secret.length < 32) throw new Error('The auth-secret file is damaged. Restore it.');
  return secret;
}
