import { eq } from 'drizzle-orm';
import { emailSchema, nameSchema, passwordSchema } from '../../shared/account.ts';
import type { Database } from '../db/database.ts';
import { accounts, users } from '../db/schema.ts';
import { hashPassword } from './password.ts';

type NewAccount = { name: string; email: string; password: string; role: 'admin' | 'member' };

/** The only way to create an account. Sign-up over the API is switched off. */
export async function createAccount(db: Database, input: NewAccount): Promise<string> {
  const name = nameSchema.parse(input.name);
  const email = emailSchema.parse(input.email);
  const password = await hashPassword(passwordSchema.parse(input.password));

  return db.transaction((tx) => {
    if (input.role === 'admin' && tx.select().from(users).where(eq(users.role, 'admin')).get()) {
      throw new Error('Es gibt schon ein Verwalterkonto.');
    }
    const { id } = tx
      .insert(users)
      .values({ name, email, role: input.role })
      .returning({ id: users.id })
      .get();
    tx.insert(accounts)
      .values({ userId: id, accountId: id, providerId: 'credential', password })
      .run();
    return id;
  });
}
