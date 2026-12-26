import type { z } from 'zod';
import { currentLanguage, t } from '../i18n/language.ts';

export class ApiError extends Error {
  override name = 'ApiError';
  /** HTTP status, or 0 when the server could not be reached. */
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

type Options = {
  method?: 'GET' | 'POST' | 'PATCH' | 'DELETE';
  body?: unknown;
  /** For the few requests that may take longer. */
  timeoutMs?: number;
};

/** A phone between two networks can wait for minutes. Until then, forms would stay locked. */
const usualTimeout = 20_000;

/** Files are sent as a form, everything else as JSON. */
function contentOf(body: unknown): RequestInit {
  // The server answers in this language.
  const headers = { 'Accept-Language': currentLanguage() };
  if (body === undefined) return { headers };
  if (body instanceof FormData) return { headers, body };
  return {
    headers: { ...headers, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  };
}

/** Calls the API and checks the answer. The message of an ApiError can be shown as it is. */
export async function api<T extends z.ZodType>(
  path: string,
  schema: T,
  { method = 'GET', body, timeoutMs = usualTimeout }: Options = {},
): Promise<z.infer<T>> {
  const signal = AbortSignal.timeout(timeoutMs);
  const noServer = () => new ApiError(0, t('errors.noServer'));
  const response = await fetch(`/api${path}`, { method, signal, ...contentOf(body) }).catch(() => {
    throw noServer();
  });
  const data: unknown = await response.json().catch(() => {
    // The connection can also break in the middle of the answer.
    if (signal.aborted) throw noServer();
    return null;
  });
  if (!response.ok) throw new ApiError(response.status, messageOf(data, response.status));
  return schema.parse(data);
}

function messageOf(data: unknown, status: number): string {
  if (status === 429) return t('errors.tooManyAttempts');
  // Our own endpoints use "error"; the sign-in library answers in English under "message".
  if (data && typeof data === 'object' && 'error' in data && typeof data.error === 'string') {
    return data.error;
  }
  return t('errors.fallback');
}

export const errorText = (error: unknown) =>
  error instanceof ApiError ? error.message : t('errors.fallback');
