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
  const name = await ask({ text: 'Name: ', schema: nameSchema, hint: 'The name is missing.' });
  const email = await ask({ text: 'Email: ', schema: emailSchema, hint: 'Invalid email.' });
  const password = await ask({
    text: `Password (at least ${passwordMinLength} characters, not shown): `,
    schema: passwordSchema,
    hint: `The password needs at least ${passwordMinLength} characters.`,
    secret: true,
  });
  await createAccount(db, { name, email, password, role: 'admin' });
  process.stdout.write('Account created. Now sign in to the app.\n');
} catch (error) {
  reportFailure(error);
} finally {
  close();
  db.$client.close();
}
