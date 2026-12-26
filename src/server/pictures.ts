import { readdirSync, rmdirSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';

/** What earlier versions wrote there: a picture, its preview, or a part of either. */
const isPicture = (name: string) => /^[\da-f-]{36}(\.preview)?(\.part)?$/.test(name);

/**
 * Deletes the pictures that earlier versions kept next to the database, and returns how many files
 * there were. Anything else in the folder stays.
 */
export function removePictures(databasePath: string): number {
  const directory = join(dirname(databasePath), 'attachments');
  let names: string[];
  try {
    names = readdirSync(directory);
  } catch (error) {
    // The normal case: nobody ever uploaded anything, or it is already gone.
    if (error instanceof Error && 'code' in error && error.code === 'ENOENT') return 0;
    throw error;
  }
  const pictures = names.filter(isPicture);
  for (const name of pictures) rmSync(join(directory, name), { force: true });
  if (pictures.length === names.length) rmdirSync(directory);
  return pictures.length;
}
