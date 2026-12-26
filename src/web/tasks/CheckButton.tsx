import { useMutation } from '@tanstack/react-query';
import { Lock } from 'lucide-react';
import type { Task } from '../../shared/tasks.ts';
import { t } from '../i18n/language.ts';
import { CheckMark } from '../ui/CheckMark.tsx';
import { foldAway, tick } from '../ui/motion.ts';
import { blockedText, toggleDone } from './queries.ts';
import { useRights } from './useRights.ts';

type CheckButtonProps = {
  task: Task;
  /** The row disappears from this view once the task is checked off or opened again. */
  leaves?: boolean;
};

export function CheckButton({ task, leaves = false }: CheckButtonProps) {
  const { canEdit, canCheck } = useRights(task);
  const done = task.status === 'done';
  const { mutate, isPending, variables } = useMutation({
    mutationFn: ({ row }: { row: HTMLElement | null; checked: boolean }) =>
      toggleDone(task, canEdit, leaves && row ? () => foldAway(row) : undefined),
  });
  // Shows the result at once; a failure is reported and turns it back.
  const checked = isPending ? variables.checked : done;
  const reason = blockedText(task);
  const label = reason ? `${task.title}: ${reason}` : t('task.check', { title: task.title });

  return (
    <button
      type="button"
      aria-label={done ? t('task.reopen', { title: task.title }) : label}
      disabled={!canCheck || isPending}
      onClick={(event) => {
        if (!done && !reason) tick(10);
        mutate({ row: event.currentTarget.closest('li'), checked: !done });
      }}
      data-checked={(checked && !reason) || undefined}
      className="-mx-3 inline-flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-full text-secondary disabled:cursor-default"
    >
      {reason ? (
        <Lock aria-hidden size={18} strokeWidth={1.75} />
      ) : (
        <CheckMark className="size-6" />
      )}
    </button>
  );
}
