import { z } from 'zod';

const pushHosts = [
  /^fcm\.googleapis\.com$/, // Chrome, Edge on Android, Samsung Internet
  /^web\.push\.apple\.com$/, // Safari on iPhone, iPad and Mac
  /^updates\.push\.services\.mozilla\.com$/, // Firefox
  /^[a-z0-9-]+\.notify\.windows\.com$/, // Edge on Windows
];

/** The server sends requests to this address, so only the known push services are allowed. */
function isPushService(value: string): boolean {
  const url = URL.parse(value);
  return (
    url !== null &&
    url.protocol === 'https:' &&
    url.port === '' &&
    url.username === '' &&
    pushHosts.some((host) => host.test(url.hostname))
  );
}

export const pushSubscriptionSchema = z.object({
  endpoint: z.string().max(2048).refine(isPushService, { error: 'Unbekannter Push-Dienst' }),
  keys: z.object({
    p256dh: z.base64url().max(200),
    auth: z.base64url().max(100),
  }),
});

export const pushProbeSchema = z.object({
  subscription: pushSubscriptionSchema,
  delaySeconds: z.union([z.literal(0), z.literal(60)]),
});

export type PushProbe = z.infer<typeof pushProbeSchema>;

export const pushProbeConfigSchema = z.object({ publicKey: z.string() });

/** What public/sw.js receives and shows. */
export type PushMessage = {
  title: string;
  body: string;
  /** Path inside the app that opens on tap. */
  path: string;
  /** Not shown on iPhone and in Safari on the Mac. */
  actions?: { action: string; title: string }[];
};
