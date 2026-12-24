import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { serve } from '@hono/node-server';
import { createApp } from './app.ts';
import { sweepAttachments } from './attachments/attachments.ts';
import { attachmentsDirectory, createAttachmentFiles } from './attachments/files.ts';
import { createAuth } from './auth/auth.ts';
import type { LogEvent } from './auth/routes.ts';
import { loadAuthSecret } from './auth/secret.ts';
import { createBackupJob } from './backup/job.ts';
import { loadConfig } from './config.ts';
import { openDatabase } from './db/database.ts';
import { runDaily } from './daily.ts';
import { deleteOldLinks, deleteRemovedPeople } from './people/people.ts';
import { emptyOldTrash } from './tasks/archive.ts';
import { createPushProbe } from './push/probe.ts';
import { createPushSender } from './push/sender.ts';

function prepare() {
  try {
    const config = loadConfig(process.env);
    const db = openDatabase(config.DATABASE_PATH);
    return { config, db, secret: config.AUTH_SECRET ?? loadAuthSecret(config.DATABASE_PATH) };
  } catch (error) {
    const reason = error instanceof Error ? error : new Error(String(error));
    const cause = reason.cause instanceof Error ? ` Cause: ${reason.cause.message}` : '';
    process.stderr.write(`Server not started. ${reason.message}${cause}\n`);
    process.exit(1);
  }
}

const { config, db, secret } = prepare();

const appUrl = new URL(config.APP_URL ?? `http://localhost:${config.PORT}`).origin;
const allowedOrigins = [
  appUrl,
  `http://localhost:${config.PORT}`,
  `http://127.0.0.1:${config.PORT}`,
  ...(config.NODE_ENV === 'development' ? ['http://localhost:5173', 'http://127.0.0.1:5173'] : []),
];
const auth = createAuth({ db, secret, appUrl, trustedOrigins: allowedOrigins });

const logEvent: LogEvent = (event, details = {}) => {
  process.stdout.write(
    `${JSON.stringify({ time: new Date().toISOString(), event, ...details })}\n`,
  );
};

function logError(errorId: string, error: Error) {
  process.stderr.write(`${new Date().toISOString()} error ${errorId} ${error.stack ?? error}\n`);
}

function pushProbe() {
  const { PUSH_PROBE, VAPID_SUBJECT, VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY } = config;
  if (!PUSH_PROBE || !VAPID_SUBJECT || !VAPID_PUBLIC_KEY || !VAPID_PRIVATE_KEY) return undefined;
  const sendPush = createPushSender({
    subject: VAPID_SUBJECT,
    publicKey: VAPID_PUBLIC_KEY,
    privateKey: VAPID_PRIVATE_KEY,
  });
  return createPushProbe({ publicKey: VAPID_PUBLIC_KEY, sendPush, logError });
}

const files = createAttachmentFiles(attachmentsDirectory(config.DATABASE_PATH));

runDaily(() => {
  if (deleteRemovedPeople(db) > 0) logEvent('people.deleted');
  deleteOldLinks(db);
  emptyOldTrash(db);
  sweepAttachments({ db, files });
}, logError);

const backup = createBackupJob({
  db,
  databasePath: config.DATABASE_PATH,
  directory: config.BACKUP_DIR ?? join(dirname(config.DATABASE_PATH), 'backups'),
  recipient: config.BACKUP_RECIPIENT,
  logEvent,
  logError,
});
void backup.runIfDue();
setInterval(() => void backup.runIfDue(), 60 * 60_000).unref();

const app = createApp({
  webRoot: fileURLToPath(new URL('../../dist/web', import.meta.url)),
  auth,
  db,
  files,
  backup,
  appUrl,
  allowedOrigins,
  logEvent,
  logError,
  pushProbe: pushProbe(),
});

const server = serve({ fetch: app.fetch, hostname: config.HOST, port: config.PORT }, (info) => {
  process.stdout.write(`Server listening on http://${config.HOST}:${info.port}\n`);
});

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.once(signal, () =>
    server.close(() => {
      db.$client.close();
      process.exit(0);
    }),
  );
}
