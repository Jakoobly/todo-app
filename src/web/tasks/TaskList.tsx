import { useMutation } from '@tanstack/react-query';
import { Circle, CircleCheck } from 'lucide-react';
import { useState } from 'react';
import type { Task } from '../../shared/tasks.ts';
import { urgencyOf } from '../../shared/urgency.ts';
import { List, ListRow } from '../ui/ListRow.tsx';
import { dueText } from './dueText.ts';
import { priorityLabels, statusLabels } from './labels.ts';
import { repeatText } from './repeatDraft.ts';
import { toggleDone } from './queries.ts';
import { TaskSheet } from './TaskSheet.tsx';

/** Rows show the title and one short line. Everything else opens on tap. */
export function TaskList({ tasks }: { tasks: Task[] }) {
  // Holds the task as it was when opened, so that a refresh cannot change the form underneath.
  const [open, setOpen] = useState<Task>();

  return (
    <>
      <List>
        {tasks.map((task) => (
          <ListRow
            key={task.id}
            leading={<CheckButton task={task} />}
            title={task.title}
            detail={detailOf(task)}
            status={urgencyOf(task)}
            onOpen={() => setOpen(task)}
          />
        ))}
      </List>
      {open && <TaskSheet task={open} onClose={() => setOpen(undefined)} />}
    </>
  );
}

const detailOf = ({ due, status, priority, repeat }: Task) =>
  [
    due && dueText(due),
    status !== 'done' && repeat && repeatText(repeat),
    (status === 'in_progress' || status === 'waiting') && statusLabels[status],
    priority === 'high' && `Priorität ${priorityLabels.high.toLowerCase()}`,
  ]
    .filter(Boolean)
    .join(' · ');

function CheckButton({ task }: { task: Task }) {
  const { mutate, isPending } = useMutation({ mutationFn: () => toggleDone(task) });
  const done = task.status === 'done';
  // Shows the result at once; a failure is reported and turns it back.
  const Icon = done === isPending ? Circle : CircleCheck;

  return (
    <button
      type="button"
      aria-label={done ? `${task.title} wieder öffnen` : `${task.title} abhaken`}
      disabled={isPending}
      onClick={() => mutate()}
      className="-mx-3 inline-flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-full text-secondary"
    >
      <Icon aria-hidden size={22} strokeWidth={1.5} />
    </button>
  );
}
