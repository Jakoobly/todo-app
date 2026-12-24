import { readdirSync, rmSync, statSync } from 'node:fs';
import { mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';

/** Next to the database and never below the web root, so that only the API can deliver them. */
export const attachmentsDirectory = (databasePath: string) =>
  join(dirname(databasePath), 'attachments');

/** Named by the id of the attachment. Nothing in the name comes from the person. */
export const isAttachmentFile = (name: string) => /^[\da-f-]{36}(\.preview)?$/.test(name);

type Kind = 'image' | 'preview';
export type AttachmentFiles = ReturnType<typeof createAttachmentFiles>;

const hour = 60 * 60_000;

/** Only a complete file gets its final name. */
async function write(target: string, bytes: Buffer) {
  await writeFile(`${target}.part`, bytes, { mode: 0o600 });
  await rename(`${target}.part`, target);
}

export function createAttachmentFiles(directory: string) {
  const path = (id: string, kind: Kind) => join(directory, kind === 'image' ? id : `${id}.preview`);

  return {
    async save(id: string, image: Buffer, preview: Buffer) {
      await mkdir(directory, { recursive: true, mode: 0o700 });
      await write(path(id, 'image'), image);
      await write(path(id, 'preview'), preview);
    },
    read: (id: string, kind: Kind) => readFile(path(id, kind)),
    async remove(id: string) {
      await Promise.all(
        (['image', 'preview'] as const).map((kind) => rm(path(id, kind), { force: true })),
      );
    },
    /** Deletes files that no attachment refers to. Very new ones may still belong to an upload. */
    sweep(known: Set<string>, now = Date.now()) {
      let names: string[];
      try {
        names = readdirSync(directory);
      } catch (error) {
        // Nobody has uploaded anything yet.
        if (error instanceof Error && 'code' in error && error.code === 'ENOENT') return;
        throw error;
      }
      for (const name of names) {
        const file = join(directory, name);
        const isKnown = known.has(name.split('.')[0] ?? '') && isAttachmentFile(name);
        if (!isKnown && now - statSync(file).mtimeMs > hour) rmSync(file, { force: true });
      }
    },
  };
}
