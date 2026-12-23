import { Encrypter } from 'age-encryption';
import { z } from 'zod';

/** An empty line in .env means "not set". */
const optional = <T extends z.ZodType>(schema: T) =>
  z.preprocess((value) => (value === '' ? undefined : value), schema.optional());

const isRecipient = (value: string) => {
  try {
    new Encrypter().addRecipient(value);
    return true;
  } catch {
    return false;
  }
};

const flag = z.stringbool().default(false);

const configSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    HOST: z.string().min(1).default('127.0.0.1'),
    DATABASE_PATH: z.string().min(1).default('./data/todo.db'),
    /** Public address of the app. Sign-in is only accepted from here. */
    APP_URL: optional(z.url({ protocol: /^https?$/ })),
    AUTH_SECRET: optional(z.string().min(32)),
    PORT: z.coerce.number().int().min(1).max(65535).default(3000),
    BACKUP_DIR: optional(z.string().min(1)),
    /** Public key from "npm run backup:key". Without it there are no backups. */
    BACKUP_RECIPIENT: optional(z.string().refine(isRecipient)),
    PUSH_PROBE: flag,
    VAPID_SUBJECT: optional(z.string().regex(/^(mailto:|https:)/)),
    VAPID_PUBLIC_KEY: optional(z.base64url()),
    VAPID_PRIVATE_KEY: optional(z.base64url()),
  })
  .superRefine((config, context) => {
    if (!config.PUSH_PROBE) return;
    for (const name of ['VAPID_SUBJECT', 'VAPID_PUBLIC_KEY', 'VAPID_PRIVATE_KEY'] as const) {
      if (!config[name]) context.addIssue({ code: 'custom', path: [name], message: 'missing' });
    }
  });

export type Config = z.infer<typeof configSchema>;

/** Validates the environment once at startup, naming variables but never their values. */
export function loadConfig(env: NodeJS.ProcessEnv): Config {
  const result = configSchema.safeParse(env);
  if (!result.success) {
    const names = [...new Set(result.error.issues.map((issue) => issue.path.join('.')))];
    throw new Error(`Invalid environment variables: ${names.join(', ')}`);
  }
  return result.data;
}
