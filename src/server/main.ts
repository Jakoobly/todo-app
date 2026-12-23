import { fileURLToPath } from 'node:url';
import { serve } from '@hono/node-server';
import { createApp } from './app.ts';
import { loadConfig } from './config.ts';

const config = loadConfig(process.env);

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
  process.once(signal, () => server.close(() => process.exit(0)));
}
