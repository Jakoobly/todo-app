import { useMutation } from '@tanstack/react-query';
import { Circle, CircleCheck } from 'lucide-react';
import type { Task } from '../../shared/tasks.ts';
import { toggleDone } from './queries.ts';
import { useRights } from './useRights.ts';

export function CheckButton({ task }: { task: Task }) {
  const { canEdit, canCheck } = useRights(task);
  const { mutate, isPending } = useMutation({ mutationFn: () => toggleDone(task, canEdit) });
  const done = task.status === 'done';
  // Shows the result at once; a failure is reported and turns it back.
  const Icon = done === isPending ? Circle : CircleCheck;

  return (
    <button
      type="button"
      aria-label={done ? `${task.title} wieder öffnen` : `${task.title} abhaken`}
      disabled={!canCheck || isPending}
      onClick={() => mutate()}
      className="-mx-3 inline-flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-full text-secondary disabled:cursor-default"
    >
      <Icon aria-hidden size={22} strokeWidth={1.5} />
    </button>
  );
}
