// Fails if a package in the lockfile has a license that was not checked for this MIT project.
import { readFileSync } from 'node:fs';
import { z } from 'zod';

// MPL-2.0 applies per file: fine as long as those packages stay unmodified.
// OFL-1.1 is for fonts: they may be bundled and shipped together with their license text.
const allowed = new Set([
  '0BSD',
  'Apache-2.0',
  'BlueOak-1.0.0',
  'BSD-2-Clause',
  'BSD-3-Clause',
  'ISC',
  'MIT',
  'MPL-2.0',
  'OFL-1.1',
]);

const lockfile = z
  .object({ packages: z.record(z.string(), z.object({ license: z.string().optional() })) })
  .parse(JSON.parse(readFileSync('package-lock.json', 'utf8')));

const unknown = Object.entries(lockfile.packages).filter(
  ([, { license }]) => !license || !allowed.has(license),
);
for (const [path, { license }] of unknown) {
  process.stderr.write(`${path || 'todo-app'}: ${license ?? 'no license'}\n`);
}
process.exitCode = unknown.length > 0 ? 1 : 0;
