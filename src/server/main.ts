import { fileURLToPath } from 'node:url';
import { serve } from '@hono/node-server';
import { createApp } from './app.ts';
import { loadConfig } from './config.ts';
import { openDatabase } from './db/database.ts';

function prepare() {
  try {
    const config = loadConfig(process.env);
    return { config, db: openDatabase(config.DATABASE_PATH) };
  } catch (error) {
    const reason = error instanceof Error ? error : new Error(String(error));
    const cause = reason.cause instanceof Error ? ` Cause: ${reason.cause.message}` : '';
    process.stderr.write(`Server not started. ${reason.message}${cause}\n`);
    process.exit(1);
  }
}

const { config, db } = prepare();

const app = createApp({
  webRoot: fileURLToPath(new URL('../../dist/web', import.meta.url)),
  logError: (errorId, error) => {
    process.stderr.write(`${new Date().toISOString()} error ${errorId} ${error.stack ?? error}\n`);
  },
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
