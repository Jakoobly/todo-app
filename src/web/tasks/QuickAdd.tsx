import { useMutation } from '@tanstack/react-query';
import { Plus } from 'lucide-react';
import { useRef } from 'react';
import type { Due } from '../../shared/due.ts';
import { errorText } from '../api/client.ts';
import { t } from '../i18n/language.ts';
import { ErrorMessage } from '../ui/Feedback.tsx';
import { createTask } from './queries.ts';

type QuickAddProps = {
  listId: string;
  parentId?: string;
  sectionId?: string;
  due?: Due;
  label?: string;
  focused?: boolean;
};

/** One tap, type, Enter. The field stays active for the next task. */
export function QuickAdd({ label = t('task.new'), focused = false, ...task }: QuickAddProps) {
  const input = useRef<HTMLInputElement>(null);
  const { mutate, error, isPending } = useMutation({
    mutationFn: (title: string) => createTask({ ...task, title }),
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
        className="flex min-h-14 items-center gap-3 rounded-card bg-surface shadow-card px-4 field-ring"
      >
        <Plus aria-hidden size={22} className="shrink-0 text-secondary" />
        <input
          ref={input}
          // oxlint-disable-next-line jsx-a11y/no-autofocus -- only set for a field that was just asked for
          autoFocus={focused}
          aria-label={label}
          placeholder={label}
          maxLength={300}
          readOnly={isPending}
          enterKeyHint="done"
          autoComplete="off"
          className="min-h-14 min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-secondary"
        />
      </form>
      {error && <ErrorMessage>{`${errorText(error)} ${t('task.textKept')}`}</ErrorMessage>}
    </>
  );
}
