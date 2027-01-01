import { useLayoutEffect, useRef, useState } from 'react';
import type { Task } from '../../shared/tasks.ts';
import { urgencyOf } from '../../shared/urgency.ts';
import { List, ListRow } from '../ui/ListRow.tsx';
import { unfoldIfNew } from '../ui/motion.ts';
import { arrange } from './arrange.ts';
import { CheckButton } from './CheckButton.tsx';
import { dueText } from './dueText.ts';
import { icons } from './icons.ts';
import { isGoal, ProgressBar, progressText } from './Progress.tsx';
import { TaskDetails } from './TaskDetails.tsx';
import { useNow } from './useNow.ts';

type TaskListProps = {
  tasks: Task[];
  /** Which tasks this view contains. The others leave it when they are checked off or reopened. */
  contains?: 'open' | 'done' | 'all';
  /** Shows waiting tasks below the one they wait for. For views in the order of the list. */
  linked?: boolean;
};

/** Rows show the title and when it is due. Everything else opens on tap. */
export function TaskList({ tasks, contains = 'open', linked = false }: TaskListProps) {
  const { setOpen, details } = useTaskDetails(tasks);
  return (
    <>
      <TaskRows tasks={tasks} contains={contains} linked={linked} onOpen={setOpen} />
      {details}
    </>
  );
}

/**
 * The details of the task that was tapped. They belong to whatever stays on the page, because the
 * task can leave its place meanwhile, and what was typed would be lost.
 */
export function useTaskDetails(tasks: Task[]) {
  const [open, setOpen] = useState<Task>();
  const details = open && (
    <TaskDetails
      task={tasks.find(({ id }) => id === open.id) ?? open}
      onClose={() => setOpen(undefined)}
    />
  );
  return { setOpen, details };
}

type TaskRowsProps = TaskListProps & { onOpen: (task: Task) => void };

/** Only the rows, for views that show the details themselves. */
export function TaskRows({ tasks, contains = 'open', linked = false, onOpen }: TaskRowsProps) {
  const now = useNow();
  const places = linked ? arrange(tasks) : tasks.map((task) => ({ task, depth: 0 }));

  if (tasks.length === 0) return null;
  return (
    <List>
      {places.map(({ task, depth }) => (
        <TaskRow
          key={task.id}
          task={task}
          depth={depth}
          now={now}
          leaves={contains !== 'all'}
          onOpen={() => onOpen(task)}
        />
      ))}
    </List>
  );
}

type TaskRowProps = {
  task: Task;
  depth: number;
  now: Date;
  leaves: boolean;
  onOpen: () => void;
};

/** A goal leads to its subtasks, any other task opens its details. */
function TaskRow(props: TaskRowProps) {
  const { task, depth, now, leaves, onOpen } = props;
  const row = useRef<HTMLLIElement>(null);
  useLayoutEffect(() => unfoldIfNew(row.current, task.id), [task.id]);
  const TaskIcon = task.icon && icons[task.icon];
  return (
    <ListRow
      ref={row}
      id={task.id}
      depth={depth}
      leading={<CheckButton task={task} leaves={leaves} />}
      title={task.title}
      icon={TaskIcon && <TaskIcon aria-hidden size={18} className="shrink-0 text-secondary" />}
      detail={task.due ? dueText(task.due, now) : ''}
      status={urgencyOf(task, now)}
      {...(isGoal(task)
        ? { to: `/aufgaben/${task.id}`, below: <GoalProgress task={task} /> }
        : { onOpen })}
    />
  );
}

/** The bar also tells a goal from a task. The exact numbers are on its page. */
const GoalProgress = ({ task }: { task: Task }) => (
  <>
    <span className="sr-only">{progressText(task.subtasks)}</span>
    <ProgressBar {...task.subtasks} />
  </>
);
