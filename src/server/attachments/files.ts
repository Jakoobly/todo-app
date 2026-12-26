import { readdirSync, rmSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import type { Database } from '../db/database.ts';
import { attachments } from '../db/schema.ts';

// The app no longer takes or shows pictures. Files from before stay until their task is deleted.

/** Next to the database and never below the web root. */
export const attachmentsDirectory = (databasePath: string) =>
  join(dirname(databasePath), 'attachments');

/** Named by the id of the attachment. Nothing in the name comes from the person. */
export const isAttachmentFile = (name: string) => /^[\da-f-]{36}(\.preview)?$/.test(name);

const hour = 60 * 60_000;

/** Cleans up after tasks, lists and people that were deleted for good. */
export function sweepAttachments(db: Database, directory: string, now = Date.now()) {
  let names: string[];
  try {
    names = readdirSync(directory);
  } catch (error) {
    // Nobody ever uploaded anything.
    if (error instanceof Error && 'code' in error && error.code === 'ENOENT') return;
    throw error;
  }
  const rows = db.select({ id: attachments.id }).from(attachments).all();
  const known = new Set(rows.map(({ id }) => id));
  for (const name of names) {
    const file = join(directory, name);
    const isKnown = known.has(name.split('.')[0] ?? '') && isAttachmentFile(name);
    if (!isKnown && now - statSync(file).mtimeMs > hour) rmSync(file, { force: true });
  }
}
