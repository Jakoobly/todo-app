// Ticket S1-07: checks whether Google permits a lasting connection to a calendar of our own.
// First run: sign in and save the connection to data/google-probe.json (ignored by Git).
// Every later run uses the saved connection, which is the test after eight days.
import { createHash, randomBytes } from 'node:crypto';
import { once } from 'node:events';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { z } from 'zod';

const scope = 'https://www.googleapis.com/auth/calendar.app.created';
const file = 'data/google-probe.json';
const api = 'https://www.googleapis.com/calendar/v3';

const savedSchema = z.object({ refreshToken: z.string(), connectedAt: z.iso.datetime() });
const tokenSchema = z.object({ access_token: z.string(), refresh_token: z.string().optional() });
const idSchema = z.object({ id: z.string() });
const changesSchema = z.object({
  items: z.array(z.object({ id: z.string(), summary: z.string().optional() })),
  nextSyncToken: z.string(),
});

const { GOOGLE_CLIENT_ID: clientId, GOOGLE_CLIENT_SECRET: clientSecret } = process.env;
if (!clientId || !clientSecret) {
  throw new Error('GOOGLE_CLIENT_ID und GOOGLE_CLIENT_SECRET fehlen in .env, siehe docs/probes.md');
}

const print = (text: string) => process.stdout.write(`${text}\n`);

async function request(url: string, init: RequestInit = {}): Promise<unknown> {
  const response = await fetch(url, { ...init, signal: AbortSignal.timeout(20_000) });
  if (response.status === 204) return null;
  const body: unknown = await response.json();
  // Google describes problems in "error"; its answers to failures contain no tokens.
  if (!response.ok) throw new Error(`Google: ${response.status} ${JSON.stringify(body)}`);
  return body;
}

const requestToken = async (parameters: Record<string, string>) =>
  tokenSchema.parse(
    await request('https://oauth2.googleapis.com/token', {
      method: 'POST',
      body: new URLSearchParams({
        client_id: clientId,
        client_secret: clientSecret,
        ...parameters,
      }),
    }),
  );

const at = (hours: number) => ({
  dateTime: new Date(Date.now() + hours * 3_600_000).toISOString(),
  timeZone: 'Europe/Berlin',
});

async function connect() {
  const state = randomBytes(24).toString('base64url');
  const verifier = randomBytes(48).toString('base64url');
  const code = Promise.withResolvers<string>();

  const server = createServer((incoming, outgoing) => {
    const url = new URL(incoming.url ?? '/', 'http://127.0.0.1');
    if (url.pathname !== '/callback') return outgoing.writeHead(404).end();
    outgoing.setHeader('Content-Type', 'text/plain; charset=utf-8');
    const value = url.searchParams.get('code');
    if (url.searchParams.get('state') !== state || !value) {
      code.reject(new Error(`Anmeldung abgebrochen: ${url.searchParams.get('error') ?? 'state'}`));
      return outgoing.writeHead(400).end('Das hat nicht geklappt. Details stehen im Terminal.');
    }
    code.resolve(value);
    return outgoing.end('Verbunden. Du kannst dieses Fenster schließen.');
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const redirectUri = `http://127.0.0.1:${(server.address() as AddressInfo).port}/callback`;

  const signIn = new URL('https://accounts.google.com/o/oauth2/v2/auth');
  signIn.search = new URLSearchParams({
    client_id: clientId ?? '',
    redirect_uri: redirectUri,
    response_type: 'code',
    scope,
    state,
    code_challenge: createHash('sha256').update(verifier).digest('base64url'),
    code_challenge_method: 'S256',
    access_type: 'offline',
    prompt: 'consent',
  }).toString();
  print(`Öffne diese Adresse auf diesem Rechner und melde dich an:\n\n${signIn}\n`);

  try {
    const tokens = await requestToken({
      grant_type: 'authorization_code',
      code: await code.promise,
      code_verifier: verifier,
      redirect_uri: redirectUri,
    });
    if (!tokens.refresh_token) throw new Error('Google hat keine dauerhafte Verbindung erteilt.');
    const saved = { refreshToken: tokens.refresh_token, connectedAt: new Date().toISOString() };
    mkdirSync('data', { recursive: true });
    writeFileSync(file, JSON.stringify(saved), { mode: 0o600 });
    return tokens.access_token;
  } finally {
    server.close();
    server.closeAllConnections();
  }
}

async function reconnect() {
  const saved = savedSchema.parse(JSON.parse(readFileSync(file, 'utf8')));
  const days = (Date.now() - Date.parse(saved.connectedAt)) / 86_400_000;
  const tokens = await requestToken({
    grant_type: 'refresh_token',
    refresh_token: saved.refreshToken,
  });
  print(`✓ Verbindung von vor ${days.toFixed(1)} Tagen funktioniert noch`);
  return tokens.access_token;
}

const accessToken = existsSync(file) ? await reconnect() : await connect();

const call = (method: string, path: string, body?: unknown) =>
  request(`${api}${path}`, {
    method,
    headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });

const calendar = idSchema.parse(
  await call('POST', '/calendars', { summary: 'To-dos (Test)', timeZone: 'Europe/Berlin' }),
);
print('✓ Kalender angelegt');
const events = `/calendars/${encodeURIComponent(calendar.id)}/events`;

try {
  const first = changesSchema.parse(await call('GET', events));
  const event = idSchema.parse(
    await call('POST', events, { summary: 'Testtermin', start: at(1), end: at(2) }),
  );
  print('✓ Termin angelegt');
  await call('PATCH', `${events}/${event.id}`, { summary: 'Testtermin geändert' });
  print('✓ Termin geändert');

  const changes = changesSchema.parse(
    await call('GET', `${events}?syncToken=${encodeURIComponent(first.nextSyncToken)}`),
  );
  if (!changes.items.some((item) => item.summary === 'Testtermin geändert')) {
    throw new Error('Die Änderung kam beim Abrufen nicht an.');
  }
  print('✓ Änderungen abgerufen');
} finally {
  await call('DELETE', `/calendars/${encodeURIComponent(calendar.id)}`);
  print('✓ Testkalender wieder gelöscht');
}
