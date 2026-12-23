// Creates the only administrator. Run once: npm run admin:create
import {
  emailSchema,
  nameSchema,
  passwordMinLength,
  passwordSchema,
} from '../../shared/account.ts';
import { createAccount } from '../auth/accounts.ts';
import { loadConfig } from '../config.ts';
import { openDatabase } from '../db/database.ts';
import { openTerminal, reportFailure } from './terminal.ts';

const { ask, close } = openTerminal();
const db = openDatabase(loadConfig(process.env).DATABASE_PATH);
try {
  const name = await ask({ text: 'Name: ', schema: nameSchema, hint: 'Der Name fehlt.' });
  const email = await ask({ text: 'E-Mail: ', schema: emailSchema, hint: 'Ungültige E-Mail.' });
  const password = await ask({
    text: `Passwort (mindestens ${passwordMinLength} Zeichen, wird nicht angezeigt): `,
    schema: passwordSchema,
    hint: `Das Passwort braucht mindestens ${passwordMinLength} Zeichen.`,
    secret: true,
  });
  await createAccount(db, { name, email, password, role: 'admin' });
  process.stdout.write('Konto angelegt. Melde dich jetzt in der App an.\n');
} catch (error) {
  reportFailure(error);
} finally {
  close();
  db.$client.close();
}
