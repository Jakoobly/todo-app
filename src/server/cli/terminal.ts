import { createInterface } from 'node:readline';
import { Writable } from 'node:stream';
import type { z } from 'zod';

type Question = { text: string; schema: z.ZodType<string>; hint: string; secret?: boolean };

/** Asks questions on the command line. Secret answers are not shown while typing. */
export function openTerminal() {
  const interactive = process.stdin.isTTY;
  let hidden = false;
  const echo = new Writable({
    write(chunk, _encoding, done) {
      if (!hidden) process.stdout.write(chunk);
      done();
    },
  });
  const terminal = createInterface({ input: process.stdin, output: echo, terminal: interactive });
  const lines = terminal[Symbol.asyncIterator]();

  /** Repeats the question until the answer is valid. Without a terminal the first answer counts. */
  async function ask(question: Question): Promise<string> {
    process.stdout.write(question.text);
    hidden = question.secret ?? false;
    const { value, done } = await lines.next();
    hidden = false;
    if (question.secret) process.stdout.write('\n');
    if (done) throw new Error('Abgebrochen.');
    const answer = question.schema.safeParse(value);
    if (answer.success) return answer.data;
    if (!interactive) throw new Error(question.hint);
    process.stdout.write(`${question.hint}\n`);
    return ask(question);
  }

  return { ask, close: () => terminal.close() };
}

/** Prints the reason instead of a stack trace. */
export function reportFailure(error: unknown) {
  process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`);
  process.exitCode = 1;
}
