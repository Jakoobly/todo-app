import { drizzleAdapter } from '@better-auth/drizzle-adapter';
import { betterAuth } from 'better-auth';
import { twoFactor } from 'better-auth/plugins';
import { passwordMaxLength, passwordMinLength } from '../../shared/account.ts';
import type { Database } from '../db/database.ts';
import { accounts, sessions, twoFactors, users, verifications } from '../db/schema.ts';
import { hashPassword, verifyPassword } from './password.ts';

type AuthOptions = {
  db: Database;
  secret: string;
  /** Address under which the app is opened. */
  appUrl: string;
  /** Further addresses, such as the development server. */
  trustedOrigins?: string[];
};

const day = 24 * 60 * 60;

export function createAuth({ db, secret, appUrl, trustedOrigins = [] }: AuthOptions) {
  return betterAuth({
    appName: 'To-dos',
    secret,
    baseURL: appUrl,
    basePath: '/api/auth',
    trustedOrigins,
    telemetry: { enabled: false },
    database: drizzleAdapter(db, {
      provider: 'sqlite',
      schema: {
        user: users,
        session: sessions,
        account: accounts,
        verification: verifications,
        twoFactor: twoFactors,
      },
    }),
    emailAndPassword: {
      enabled: true,
      // People join by invitation only.
      disableSignUp: true,
      minPasswordLength: passwordMinLength,
      maxPasswordLength: passwordMaxLength,
      password: {
        hash: hashPassword,
        verify: ({ hash, password }) => verifyPassword(hash, password),
      },
    },
    user: {
      additionalFields: {
        role: { type: ['admin', 'member'], required: true, defaultValue: 'member', input: false },
      },
    },
    session: { expiresIn: 30 * day, updateAge: day },
    databaseHooks: {
      session: {
        create: {
          // Not needed for anything, so it is not stored.
          before: async (session) => ({ data: { ...session, ipAddress: null, userAgent: null } }),
        },
      },
    },
    rateLimit: { enabled: true },
    plugins: [twoFactor({ issuer: 'To-dos' })],
    logger: { level: 'error' },
  });
}

export type Auth = ReturnType<typeof createAuth>;
export type SessionUser = Auth['$Infer']['Session']['user'];
