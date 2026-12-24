import { useMutation } from '@tanstack/react-query';
import { Plus } from 'lucide-react';
import { useRef } from 'react';
import type { Due } from '../../shared/due.ts';
import { errorText } from '../api/client.ts';
import { ErrorMessage } from '../ui/Feedback.tsx';
import { createTask } from './queries.ts';

type QuickAddProps = { listId: string; parentId?: string; due?: Due; label?: string };

/** One tap, type, Enter. The field stays active for the next task. */
export function QuickAdd({ listId, parentId, due, label = 'Neue Aufgabe' }: QuickAddProps) {
  const input = useRef<HTMLInputElement>(null);
  const { mutate, error, isPending } = useMutation({
    mutationFn: (title: string) =>
      createTask({ listId, title, ...(parentId ? { parentId } : {}), ...(due ? { due } : {}) }),
    // The text only disappears once the server has it.
    onSuccess: () => {
      if (input.current) input.current.value = '';
    },
  });

  return (
    <>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          const title = input.current?.value.trim();
          if (title && !isPending) mutate(title);
        }}
        className="flex min-h-14 items-center gap-3 rounded-card bg-surface px-4 focus-ring"
      >
        <Plus aria-hidden size={22} className="shrink-0 text-secondary" />
        <input
          ref={input}
          aria-label={label}
          placeholder={label}
          maxLength={300}
          readOnly={isPending}
          enterKeyHint="done"
          autoComplete="off"
          className="min-h-14 min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-secondary"
        />
      </form>
      {error && <ErrorMessage>{errorText(error)} Dein Text steht noch im Feld.</ErrorMessage>}
    </>
  );
}
