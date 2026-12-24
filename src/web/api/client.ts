import type { z } from 'zod';

const fallback = 'Das hat nicht geklappt. Versuche es noch einmal.';

export class ApiError extends Error {
  override name = 'ApiError';
  /** HTTP status, or 0 when the server could not be reached. */
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

type Options = { method?: 'GET' | 'POST' | 'PATCH' | 'DELETE'; body?: unknown };

/** Files are sent as a form, everything else as JSON. */
function contentOf(body: unknown): RequestInit {
  if (body === undefined) return {};
  if (body instanceof FormData) return { body };
  return { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) };
}

/** Calls the API and checks the answer. The message of an ApiError can be shown as it is. */
export async function api<T extends z.ZodType>(
  path: string,
  schema: T,
  { method = 'GET', body }: Options = {},
): Promise<z.infer<T>> {
  const response = await fetch(`/api${path}`, { method, ...contentOf(body) }).catch(() => {
    throw new ApiError(0, 'Keine Verbindung zum Server.');
  });
  const data: unknown = await response.json().catch(() => null);
  if (!response.ok) throw new ApiError(response.status, messageOf(data, response.status));
  return schema.parse(data);
}

function messageOf(data: unknown, status: number): string {
  if (status === 429) return 'Zu viele Versuche. Warte ein paar Minuten.';
  // Our own endpoints use "error"; the sign-in library answers in English under "message".
  if (data && typeof data === 'object' && 'error' in data && typeof data.error === 'string') {
    return data.error;
  }
  return fallback;
}

export const errorText = (error: unknown) => (error instanceof ApiError ? error.message : fallback);
