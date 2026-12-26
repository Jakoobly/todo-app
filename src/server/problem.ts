import type { Context } from 'hono';
import type { z } from 'zod';
import type { Values } from '../shared/i18n.ts';
import type { ServerText } from './i18n/texts.ts';

type ProblemStatus = 400 | 403 | 404 | 409 | 410 | 413 | 415 | 429;

/** An expected failure. The app answers with its text in the language of the person. */
export class Problem extends Error {
  override name = 'Problem';
  readonly status: ProblemStatus;

  readonly text: ServerText;
  readonly values: Values;

  constructor(status: ProblemStatus, text: ServerText, values: Values = {}) {
    super(text);
    this.status = status;
    this.text = text;
    this.values = values;
  }
}

/** Reads the JSON body. Anything that does not match the schema is refused with the text. */
export async function readBody<T extends z.ZodType>(
  c: Context,
  schema: T,
  text: ServerText,
): Promise<z.output<T>> {
  const input = schema.safeParse(await c.req.json().catch(() => null));
  if (!input.success) throw new Problem(400, text);
  return input.data;
}
