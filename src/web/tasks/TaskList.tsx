import { useMutation, useQuery } from '@tanstack/react-query';
import { Circle, CircleCheck } from 'lucide-react';
import { useState } from 'react';
import type { Task } from '../../shared/tasks.ts';
import { urgencyOf } from '../../shared/urgency.ts';
import { List, ListRow } from '../ui/ListRow.tsx';
import { listsQuery } from '../lists/queries.ts';
import { dueText } from './dueText.ts';
import { priorityLabels, statusLabels } from './labels.ts';
import { repeatText } from './repeatDraft.ts';
import { toggleDone } from './queries.ts';
import { TaskInfoSheet } from './TaskInfoSheet.tsx';
import { TaskSheet } from './TaskSheet.tsx';
import { useNow } from './useNow.ts';

type TaskListProps = {
  tasks: Task[];
  /** Names the list of each task, for views that mix several. */
  showList?: boolean;
};

/** Rows show the title and one short line. Everything else opens on tap. */
export function TaskList({ tasks, showList = false }: TaskListProps) {
  const now = useNow();
  const { data: lists = [] } = useQuery(listsQuery);
  // Until the lists are loaded, nothing is offered that the server might refuse.
  const canEdit = ({ listId }: Task) =>
    lists.some(({ id, role }) => id === listId && role !== 'view');
  const listName = ({ listId }: Task) =>
    showList ? lists.find(({ id }) => id === listId)?.name : undefined;
  // Holds the task as it was when opened, so that a refresh cannot change the form underneath.
  const [open, setOpen] = useState<Task>();
  const Details = open && !canEdit(open) ? TaskInfoSheet : TaskSheet;

  return (
    <>
      <List>
        {tasks.map((task) => (
          <ListRow
            key={task.id}
            leading={<CheckButton task={task} disabled={!canEdit(task)} />}
            title={task.title}
            detail={[...detailsOf(task, now), listName(task)].filter(Boolean).join(' · ')}
            status={urgencyOf(task, now)}
            onOpen={() => setOpen(task)}
          />
        ))}
      </List>
      {open && <Details task={open} onClose={() => setOpen(undefined)} />}
    </>
  );
}

const detailsOf = ({ due, status, priority, repeat }: Task, now: Date) => [
  due && dueText(due, now),
  status !== 'done' && repeat && repeatText(repeat),
  (status === 'in_progress' || status === 'waiting') && statusLabels[status],
  priority === 'high' && `Priorität ${priorityLabels.high.toLowerCase()}`,
];

function CheckButton({ task, disabled }: { task: Task; disabled: boolean }) {
  const { mutate, isPending } = useMutation({ mutationFn: () => toggleDone(task) });
  const done = task.status === 'done';
  // Shows the result at once; a failure is reported and turns it back.
  const Icon = done === isPending ? Circle : CircleCheck;

  return (
    <button
      type="button"
      aria-label={done ? `${task.title} wieder öffnen` : `${task.title} abhaken`}
      disabled={disabled || isPending}
      onClick={() => mutate()}
      className="-mx-3 inline-flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-full text-secondary disabled:cursor-default"
    >
      <Icon aria-hidden size={22} strokeWidth={1.5} />
    </button>
  );
}
