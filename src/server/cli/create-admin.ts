// Creates the only administrator. Run once: npm run admin:create
import { createInterface } from 'node:readline';
import { Writable } from 'node:stream';
import type { z } from 'zod';
import {
  emailSchema,
  nameSchema,
  passwordMinLength,
  passwordSchema,
} from '../../shared/account.ts';
import { createAccount } from '../auth/accounts.ts';
import { loadConfig } from '../config.ts';
import { openDatabase } from '../db/database.ts';

const interactive = process.stdin.isTTY;
let hidden = false;
const echo = new Writable({
  write(chunk, _encoding, done) {
    if (!hidden) process.stdout.write(chunk);
    done();
  },
});
const terminal = createInterface({ input: process.stdin, output: echo, terminal: interactive });
const lines = terminal[Symbol.asyncIterator]();

type Question = { text: string; schema: z.ZodType<string>; hint: string; secret?: boolean };

/** Repeats the question until the answer is valid. Without a terminal the first answer counts. */
async function ask(question: Question): Promise<string> {
  process.stdout.write(question.text);
  hidden = question.secret ?? false;
  const { value, done } = await lines.next();
  hidden = false;
  if (question.secret) process.stdout.write('\n');
  if (done) throw new Error('Abgebrochen.');
  const answer = question.schema.safeParse(value);
  if (answer.success) return answer.data;
  if (!interactive) throw new Error(question.hint);
  process.stdout.write(`${question.hint}\n`);
  return ask(question);
}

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
  process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`);
  process.exitCode = 1;
} finally {
  terminal.close();
  db.$client.close();
}
