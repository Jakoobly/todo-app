import { sendNotification } from 'web-push';
import type { PushMessage, PushProbe } from '../../shared/push.ts';

export type VapidKeys = { subject: string; publicKey: string; privateKey: string };

export type SendPush = (
  subscription: PushProbe['subscription'],
  message: PushMessage,
) => Promise<void>;

export function createPushSender(vapidDetails: VapidKeys): SendPush {
  return async (subscription, message) => {
    await sendNotification(subscription, JSON.stringify(message), {
      vapidDetails,
      TTL: 60 * 60,
      urgency: 'high',
      timeout: 10_000,
    });
  };
}
