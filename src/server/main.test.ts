import { spawnSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, it } from 'vitest';
import { temporaryDatabasePath } from './testing/database.ts';

const main = fileURLToPath(new URL('./main.ts', import.meta.url));

it('stops with a clear message when the database cannot be prepared', () => {
  const path = temporaryDatabasePath();
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, 'this is not a database file, only text that is long enough to be read');

  const result = spawnSync(process.execPath, [main], {
    env: { PATH: process.env.PATH, DATABASE_PATH: path, PORT: '3999' },
    encoding: 'utf8',
    timeout: 10_000,
  });

  expect(result.status).toBe(1);
  expect(result.stderr).toContain('Server not started');
  expect(result.stdout).not.toContain('listening');
});
