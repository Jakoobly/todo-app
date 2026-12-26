import { eq } from 'drizzle-orm';
import { emailSchema, nameSchema, passwordSchema } from '../../shared/account.ts';
import type { Database, Transaction } from '../db/database.ts';
import { accounts, lists, users } from '../db/schema.ts';
import { hashPassword } from './password.ts';

export class EmailTakenError extends Error {
  override name = 'EmailTakenError';
}

type Role = 'admin' | 'member';
type NewAccount = { name: string; email: string; password: string; role: Role };

/** Creates an account directly. Everyone but the administrator joins through an invitation. */
export async function createAccount(db: Database, input: NewAccount): Promise<string> {
  const person = { name: nameSchema.parse(input.name), email: emailSchema.parse(input.email) };
  const passwordHash = await hashPassword(passwordSchema.parse(input.password));
  return db.transaction((tx) =>
    insertAccount(tx, { ...person, role: input.role, passwordHash, listName: 'Aufgaben' }),
  );
}

type AccountRow = {
  name: string;
  email: string;
  role: Role;
  passwordHash: string;
  listName: string;
};

export function insertAccount(tx: Transaction, row: AccountRow): string {
  const { name, email, role, passwordHash, listName } = row;
  if (role === 'admin' && tx.select().from(users).where(eq(users.role, 'admin')).get()) {
    throw new Error('There already is an administrator account.');
  }
  if (tx.select().from(users).where(eq(users.email, email)).get()) {
    throw new EmailTakenError('There already is an account for this email.');
  }
  const { id } = tx.insert(users).values({ name, email, role }).returning({ id: users.id }).get();
  tx.insert(accounts)
    .values({ userId: id, accountId: id, providerId: 'credential', password: passwordHash })
    .run();
  // Everyone starts with one list, so that the first task has a place.
  tx.insert(lists).values({ ownerId: id, name: listName }).run();
  return id;
}
