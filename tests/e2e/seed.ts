// Fills the empty test database before the server starts.
import { createAccount } from '../../src/server/auth/accounts.ts';
import { loadConfig } from '../../src/server/config.ts';
import { openDatabase } from '../../src/server/db/database.ts';
import { admin, member, other, partner, password } from './people.ts';

const db = openDatabase(loadConfig(process.env).DATABASE_PATH);
await createAccount(db, { ...admin, password, role: 'admin' });
await Promise.all(
  [member, partner, other('desktop'), other('mobile')].map((person) =>
    createAccount(db, { ...person, password, role: 'member' }),
  ),
);
db.$client.close();
