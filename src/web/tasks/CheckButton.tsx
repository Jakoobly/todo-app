import { useMutation } from '@tanstack/react-query';
import { Circle, CircleCheck, Lock } from 'lucide-react';
import type { Task } from '../../shared/tasks.ts';
import { blockedText, toggleDone } from './queries.ts';
import { useRights } from './useRights.ts';

export function CheckButton({ task }: { task: Task }) {
  const { canEdit, canCheck } = useRights(task);
  const { mutate, isPending } = useMutation({ mutationFn: () => toggleDone(task, canEdit) });
  const done = task.status === 'done';
  // Shows the result at once; a failure is reported and turns it back.
  const checked = done === isPending ? Circle : CircleCheck;
  const reason = blockedText(task);
  const Icon = reason ? Lock : checked;
  const label = reason ? `${task.title}: ${reason}` : `${task.title} abhaken`;

  return (
    <button
      type="button"
      aria-label={done ? `${task.title} wieder öffnen` : label}
      disabled={!canCheck || isPending}
      onClick={() => mutate()}
      className="-mx-3 inline-flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-full text-secondary disabled:cursor-default"
    >
      <Icon aria-hidden size={reason ? 18 : 22} strokeWidth={1.5} />
    </button>
  );
}
