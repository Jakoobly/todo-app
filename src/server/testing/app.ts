import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createOTP } from '@better-auth/utils/otp';
import { vi } from 'vitest';
import { createApp } from '../app.ts';
import { attachmentsDirectory, createAttachmentFiles } from '../attachments/files.ts';
import { createAccount } from '../auth/accounts.ts';
import { createAuth } from '../auth/auth.ts';
import type { LogEvent } from '../auth/routes.ts';
import { createBackupJob } from '../backup/job.ts';
import { createTestDatabase } from './database.ts';

export const appUrl = 'http://localhost:3000';
export const password = 'ein langes Testpasswort';

type RequestOptions = { method?: string; body?: unknown; cookie?: string; origin?: string };

let clients = 0;

/** A complete app with its own database, driven over HTTP like a browser would. */
export function createTestApp() {
  const db = createTestDatabase();
  const auth = createAuth({ db, secret: 'test-secret-with-at-least-32-characters', appUrl });
  const logEvent = vi.fn<LogEvent>();
  const logError = vi.fn();
  const webRoot = fileURLToPath(new URL('./web', import.meta.url));
  const backup = createBackupJob({
    db,
    databasePath: db.$client.name,
    directory: join(dirname(db.$client.name), 'backups'),
    logEvent,
    logError,
  });
  const files = createAttachmentFiles(attachmentsDirectory(db.$client.name));
  const app = createApp({
    files,
    backup,
    webRoot,
    logError,
    logEvent,
    auth,
    db,
    appUrl,
    allowedOrigins: [appUrl],
  });

  function request(path: string, options: RequestOptions = {}) {
    const { method = 'GET', body, cookie, origin = appUrl } = options;
    clients += 1;
    const headers = new Headers({
      origin,
      // Every request counts as another sender, so that only the limits under test apply.
      'x-forwarded-for': `10.0.${Math.floor(clients / 250)}.${(clients % 250) + 1}`,
    });
    if (cookie) headers.set('cookie', cookie);
    const isForm = body instanceof FormData;
    if (body !== undefined && !isForm) headers.set('content-type', 'application/json');
    return app.request(`${appUrl}${path}`, {
      method,
      headers,
      ...(body === undefined ? {} : { body: isForm ? body : JSON.stringify(body) }),
    });
  }

  const signIn = (email: string, secret = password) =>
    request('/api/auth/sign-in/email', { method: 'POST', body: { email, password: secret } });

  /** Creates a member and returns the cookie of a fresh session. */
  async function member(name: string) {
    const email = `${name.toLowerCase()}@example.org`;
    const id = await createAccount(db, { name, email, password, role: 'member' });
    return { id, email, cookie: cookieOf(await signIn(email)) };
  }

  /** Creates the administrator including the second factor. */
  async function admin() {
    const email = 'admin@example.org';
    const id = await createAccount(db, { name: 'Admin', email, password, role: 'admin' });
    const first = cookieOf(await signIn(email));
    const { totp, backupCodes } = await enableTwoFactor(first);
    const verified = await request('/api/auth/two-factor/verify-totp', {
      method: 'POST',
      cookie: first,
      body: { code: await totp() },
    });
    return { id, email, cookie: cookieOf(verified), totp, backupCodes };
  }

  async function enableTwoFactor(cookie: string) {
    const response = await request('/api/auth/two-factor/enable', {
      method: 'POST',
      cookie,
      body: { password },
    });
    const { totpURI, backupCodes } = (await response.json()) as {
      totpURI: string;
      backupCodes: string[];
    };
    return { totp: () => codeFor(totpURI), backupCodes };
  }

  return {
    app,
    auth,
    db,
    files,
    logEvent,
    logError,
    request,
    signIn,
    member,
    admin,
    enableTwoFactor,
  };
}

/** The cookies of a response in the form in which a browser sends them back. */
export const cookieOf = (response: Response) =>
  response.headers
    .getSetCookie()
    .map((cookie) => cookie.split(';')[0])
    .join('; ');

/** Calculates the current code like an authenticator app. */
async function codeFor(totpURI: string): Promise<string> {
  const secret = new URL(totpURI).searchParams.get('secret') ?? '';
  return createOTP(fromBase32(secret)).totp();
}

function fromBase32(value: string): string {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  const bits = [...value.replace(/=+$/, '')]
    .map((char) => alphabet.indexOf(char).toString(2).padStart(5, '0'))
    .join('');
  const bytes = bits.match(/.{8}/g)?.map((byte) => Number.parseInt(byte, 2)) ?? [];
  return Buffer.from(bytes).toString();
}
