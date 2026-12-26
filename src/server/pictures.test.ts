import { randomUUID } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { expect, it } from 'vitest';
import { removePictures } from './pictures.ts';
import { temporaryDatabasePath } from './testing/database.ts';

function setup() {
  const databasePath = temporaryDatabasePath();
  const folder = join(dirname(databasePath), 'attachments');
  mkdirSync(folder, { recursive: true });
  writeFileSync(databasePath, 'Datenbank');
  const id = randomUUID();
  for (const name of [id, `${id}.preview`, `${randomUUID()}.part`]) {
    writeFileSync(join(folder, name), 'Bild');
  }
  return { databasePath, folder };
}

it('deletes all pictures and nothing next to them', () => {
  const { databasePath, folder } = setup();
  expect(removePictures(databasePath)).toBe(3);
  expect(existsSync(folder)).toBe(false);
  expect(existsSync(databasePath)).toBe(true);
  expect(removePictures(databasePath)).toBe(0);
});

it('leaves files alone that the app did not write', () => {
  const { databasePath, folder } = setup();
  writeFileSync(join(folder, 'urlaub.jpg'), 'Bild');
  expect(removePictures(databasePath)).toBe(3);
  expect(readdirSync(folder)).toEqual(['urlaub.jpg']);
});
