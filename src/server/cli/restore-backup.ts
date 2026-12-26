// Restores a backup on an empty system: npm run backup:restore -- <file>
import { z } from 'zod';
import { restoreBackup } from '../backup/archive.ts';
import { loadConfig } from '../config.ts';
import { openTerminal, reportFailure } from './terminal.ts';

const { ask, close } = openTerminal();
try {
  const file = process.argv[2];
  if (!file) throw new Error('Name the backup file: npm run backup:restore -- <file>');
  const { DATABASE_PATH: databasePath, AUTH_SECRET: configuredSecret } = loadConfig(process.env);
  const identity = await ask({
    text: 'Secret key (not shown): ',
    schema: z.string().trim().min(1),
    hint: 'The key is missing.',
    secret: true,
  });
  const { hasSecret } = await restoreBackup({ file, identity, databasePath });
  process.stdout.write('Restored. You can start the app now.\n');
  if (!hasSecret && !configuredSecret) {
    process.stdout.write(
      'Warning: First add the previous AUTH_SECRET to .env. It is not in the backup.\n',
    );
  }
} catch (error) {
  reportFailure(error);
} finally {
  close();
}
