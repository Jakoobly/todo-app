import { useSyncExternalStore } from 'react';
import { Button } from './Button.tsx';
import { Dialog } from './Dialog.tsx';

type Question = { title: string; text: string; yes: string; no: string };

let current: (Question & { answer: (yes: boolean) => void }) | undefined;
const listeners = new Set<() => void>();

function set(question: typeof current) {
  current = question;
  for (const listener of listeners) listener();
}

/** Asks from anywhere, also when the row or sheet that led to the question is already gone. */
export function ask(question: Question): Promise<boolean> {
  // Only one question fits on the screen. The older one counts as "no".
  current?.answer(false);
  return new Promise((resolve) => {
    set({
      ...question,
      answer: (yes) => {
        set(undefined);
        resolve(yes);
      },
    });
  });
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

/** Shows what was asked with `ask`. Belongs into the layout once. */
export function QuestionDialog() {
  const question = useSyncExternalStore(subscribe, () => current);
  if (!question) return null;
  return (
    <Dialog
      open
      title={question.title}
      onClose={() => question.answer(false)}
      actions={
        <>
          <Button onClick={() => question.answer(false)}>{question.no}</Button>
          <Button variant="primary" onClick={() => question.answer(true)}>
            {question.yes}
          </Button>
        </>
      }
    >
      <span className="wrap-anywhere">{question.text}</span>
    </Dialog>
  );
}
