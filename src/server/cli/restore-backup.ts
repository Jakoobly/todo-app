// Restores a backup on an empty system: npm run backup:restore -- <file>
import { z } from 'zod';
import { restoreBackup } from '../backup/archive.ts';
import { loadConfig } from '../config.ts';
import { openTerminal, reportFailure } from './terminal.ts';

const { ask, close } = openTerminal();
try {
  const file = process.argv[2];
  if (!file) throw new Error('Gib die Sicherungsdatei an: npm run backup:restore -- <Datei>');
  const { DATABASE_PATH: databasePath, AUTH_SECRET: configuredSecret } = loadConfig(process.env);
  const identity = await ask({
    text: 'Geheimer Schlüssel (wird nicht angezeigt): ',
    schema: z.string().trim().min(1),
    hint: 'Der Schlüssel fehlt.',
    secret: true,
  });
  const { hasSecret } = await restoreBackup({ file, identity, databasePath });
  process.stdout.write('Wiederhergestellt. Du kannst die App jetzt starten.\n');
  if (!hasSecret && !configuredSecret) {
    process.stdout.write(
      'Achtung: Trage zuerst das frühere AUTH_SECRET in .env ein. Es ist nicht in der Sicherung.\n',
    );
  }
} catch (error) {
  reportFailure(error);
} finally {
  close();
}
