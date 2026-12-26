import { Bookmark } from 'lucide-react';
import { useLayoutEffect, useRef, useState } from 'react';
import type { Member } from '../../shared/lists.ts';
import type { Task } from '../../shared/tasks.ts';
import { urgencyOf } from '../../shared/urgency.ts';
import { t } from '../i18n/language.ts';
import { Avatar } from '../ui/Avatar.tsx';
import { List, ListRow } from '../ui/ListRow.tsx';
import { unfoldIfNew } from '../ui/motion.ts';
import { arrange } from './arrange.ts';
import { CheckButton } from './CheckButton.tsx';
import { dueText } from './dueText.ts';
import { icons } from './icons.ts';
import { statusLabel } from './labels.ts';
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
  /** Which tasks this view contains. The others leave it when they are checked off or reopened. */
  contains?: 'open' | 'done' | 'all';
  /** Shows waiting tasks below the one they wait for. For views in the order of the list. */
  linked?: boolean;
};

/** Rows show the title and one short line. Everything else opens on tap. */
export function TaskList({
  tasks,
  showList = false,
  contains = 'open',
  linked = false,
}: TaskListProps) {
  const now = useNow();
  const [open, setOpen] = useState<Task>();
  const places = linked
    ? arrange(tasks)
    : tasks.map((task) => ({ task, depth: 0, followsDirectly: false }));

  return (
    <>
      {tasks.length > 0 && (
        <List>
          {places.map(({ task, depth, followsDirectly }) => (
            <TaskRow
              key={task.id}
              task={task}
              depth={depth}
              followsDirectly={followsDirectly}
              now={now}
              showList={showList}
              leaves={contains !== 'all'}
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

type TaskRowProps = {
  task: Task;
  depth: number;
  followsDirectly: boolean;
  now: Date;
  showList: boolean;
  leaves: boolean;
  onOpen: () => void;
};

/** A goal leads to its subtasks, any other task opens its details. */
function TaskRow(props: TaskRowProps) {
  const { task, depth, followsDirectly, now, showList, leaves, onOpen } = props;
  const row = useRef<HTMLLIElement>(null);
  useLayoutEffect(() => unfoldIfNew(row.current, task.id), [task.id]);
  const { list } = useRights(task);
  const TaskIcon = task.icon && icons[task.icon];
  return (
    <ListRow
      ref={row}
      id={task.id}
      depth={depth}
      leading={<CheckButton task={task} leaves={leaves} />}
      title={task.title}
      icon={TaskIcon && <TaskIcon aria-hidden size={18} className="shrink-0 text-secondary" />}
      detail={[
        followsDirectly ? t('task.afterAbove') : blockedText(task),
        ...detailsOf(task, now),
        ...(showList ? [task.parent?.title, list?.name] : []),
      ]
        .filter(Boolean)
        .join(' · ')}
      status={urgencyOf(task, now)}
      trailing={
        <>
          {task.flagged && (
            <Bookmark aria-label={t('nav.flagged')} size={18} className="shrink-0 fill-current" />
          )}
          <Assignee task={task} members={list?.members ?? []} />
        </>
      }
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
  const { due, status, priority, repeat, tags, subtasks } = task;
  return [
    isGoal(task) && progressText(subtasks),
    due && dueText(due, now),
    status !== 'done' && repeat && repeatText(repeat),
    (status === 'in_progress' || status === 'waiting') && statusLabel(status),
    priority === 'high' && t('task.highPriority'),
    tags.map((tag) => `#${tag}`).join(' '),
    task.attachmentCount > 0 && t('task.attachments', { count: task.attachmentCount }),
    task.commentCount > 0 && t('task.comments', { count: task.commentCount }),
  ];
};
