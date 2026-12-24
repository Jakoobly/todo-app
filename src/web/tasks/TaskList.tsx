import { useState } from 'react';
import type { Member } from '../../shared/lists.ts';
import type { Task } from '../../shared/tasks.ts';
import { urgencyOf } from '../../shared/urgency.ts';
import { Avatar } from '../ui/Avatar.tsx';
import { List, ListRow } from '../ui/ListRow.tsx';
import { CheckButton } from './CheckButton.tsx';
import { dueText } from './dueText.ts';
import { priorityLabels, statusLabels } from './labels.ts';
import { isGoal, ProgressBar, progressText } from './Progress.tsx';
import { blockedText } from './queries.ts';
import { repeatText } from './repeatDraft.ts';
import { TaskDetails } from './TaskDetails.tsx';
import { useNow } from './useNow.ts';
import { useRights } from './useRights.ts';

type TaskListProps = {
  tasks: Task[];
  /** Names the goal and the list of each task, for views that mix several. */
  showList?: boolean;
};

/** Rows show the title and one short line. Everything else opens on tap. */
export function TaskList({ tasks, showList = false }: TaskListProps) {
  const now = useNow();
  const [open, setOpen] = useState<Task>();

  return (
    <>
      {tasks.length > 0 && (
        <List>
          {tasks.map((task) => (
            <TaskRow
              key={task.id}
              task={task}
              now={now}
              showList={showList}
              onOpen={() => setOpen(task)}
            />
          ))}
        </List>
      )}
      {open && (
        <TaskDetails
          task={tasks.find(({ id }) => id === open.id) ?? open}
          onClose={() => setOpen(undefined)}
        />
      )}
    </>
  );
}

type TaskRowProps = { task: Task; now: Date; showList: boolean; onOpen: () => void };

/** A goal leads to its subtasks, any other task opens its details. */
function TaskRow({ task, now, showList, onOpen }: TaskRowProps) {
  const { list } = useRights(task);
  return (
    <ListRow
      leading={<CheckButton task={task} />}
      title={task.title}
      detail={[...detailsOf(task, now), ...(showList ? [task.parent?.title, list?.name] : [])]
        .filter(Boolean)
        .join(' · ')}
      status={urgencyOf(task, now)}
      trailing={<Assignee task={task} members={list?.members ?? []} />}
      {...(isGoal(task)
        ? { to: `/aufgaben/${task.id}`, below: <ProgressBar {...task.subtasks} /> }
        : { onOpen })}
    />
  );
}

/** Only in shared lists, because in private ones the answer is always the same. */
function Assignee({ task, members }: { task: Task; members: Member[] }) {
  const person = members.length > 1 && members.find(({ id }) => id === task.assigneeId);
  return person ? <Avatar name={person.name} /> : null;
}

const detailsOf = (task: Task, now: Date) => {
  const { due, status, priority, repeat, commentCount, subtasks } = task;
  return [
    blockedText(task),
    isGoal(task) && progressText(subtasks),
    due && dueText(due, now),
    status !== 'done' && repeat && repeatText(repeat),
    (status === 'in_progress' || status === 'waiting') && statusLabels[status],
    priority === 'high' && `Priorität ${priorityLabels.high.toLowerCase()}`,
    commentCount > 0 && `${commentCount} ${commentCount === 1 ? 'Kommentar' : 'Kommentare'}`,
  ];
};
