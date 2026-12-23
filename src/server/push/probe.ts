import { Hono } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import { pushProbeSchema } from '../../shared/push.ts';
import type { SendPush } from './sender.ts';

type ProbeOptions = {
  publicKey: string;
  sendPush: SendPush;
  logError: (errorId: string, error: Error) => void;
};

const windowMs = 60_000;
const maxPerWindow = 10;

/**
 * Temporary routes for ticket S1-06. They only exist while PUSH_PROBE is on, store nothing and
 * limit how much a stranger could send through the public test address.
 */
export function createPushProbe({ publicKey, sendPush, logError }: ProbeOptions): Hono {
  const app = new Hono();
  let recent: number[] = [];

  app.get('/', (c) => c.json({ publicKey }));

  app.post('/', bodyLimit({ maxSize: 8 * 1024 }), async (c) => {
    const now = Date.now();
    recent = recent.filter((time) => now - time < windowMs);
    if (recent.length >= maxPerWindow) {
      return c.json({ error: 'Zu viele Testnachrichten. Warte eine Minute.' }, 429);
    }

    const input = pushProbeSchema.safeParse(await c.req.json().catch(() => null));
    if (!input.success) return c.json({ error: 'Ungültige Anfrage' }, 400);
    recent.push(now);

    const { subscription, delaySeconds } = input.data;
    const send = () =>
      sendPush(subscription, {
        title: 'Testnachricht',
        body: 'Push funktioniert auf diesem Gerät.',
        path: '/intern/push?geoeffnet=1',
        actions: [
          { action: 'done', title: 'Erledigt' },
          { action: 'later', title: 'Später erinnern' },
        ],
      });

    if (delaySeconds === 0) {
      await send();
    } else {
      setTimeout(() => {
        send().catch((error: unknown) => {
          logError('push-probe', error instanceof Error ? error : new Error(String(error)));
        });
      }, delaySeconds * 1000).unref();
    }
    return c.json({ ok: true }, 202);
  });

  return app;
}
