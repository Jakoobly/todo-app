import type { Context } from 'hono';
import type { z } from 'zod';

type ProblemStatus = 400 | 403 | 404 | 409 | 413 | 415 | 429;

/** An expected failure, described in words for the person. The app turns it into the answer. */
export class Problem extends Error {
  override name = 'Problem';
  readonly status: ProblemStatus;

  constructor(status: ProblemStatus, message: string) {
    super(message);
    this.status = status;
  }
}

/** Reads the JSON body. Anything that does not match the schema is refused with the message. */
export async function readBody<T extends z.ZodType>(
  c: Context,
  schema: T,
  message: string,
): Promise<z.output<T>> {
  const input = schema.safeParse(await c.req.json().catch(() => null));
  if (!input.success) throw new Problem(400, message);
  return input.data;
}
