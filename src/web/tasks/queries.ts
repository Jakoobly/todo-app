import { queryOptions } from '@tanstack/react-query';
import { z } from 'zod';
import {
  candidatesSchema,
  doneTodaySchema,
  tagsSchema,
  taskPageSchema,
  type NewTask,
  type Task,
  type TaskChange,
  taskSchema,
  tasksSchema,
  taskWithSubtasksSchema,
  trashSchema,
} from '../../shared/tasks.ts';
import type { Order } from '../../shared/lists.ts';
import { api, errorText } from '../api/client.ts';
import { queryClient } from '../auth/queries.ts';
import { t } from '../i18n/language.ts';
import { refreshAll, refreshInterval } from '../lists/queries.ts';
import { deviceTimeZone } from './dueText.ts';
import { ask } from '../ui/Question.tsx';
import { celebrate } from '../ui/Celebration.tsx';
import { announceArrival } from '../ui/motion.ts';
import { showToast } from '../ui/Toast.tsx';

// Every key starts with "tasks", so one change refreshes all views.
export const refreshTasks = () => queryClient.invalidateQueries({ queryKey: ['tasks'] });

export const tasksQuery = (listId: string) =>
  queryOptions({
    queryKey: ['tasks', 'list', listId],
    queryFn: () => api(`/lists/${listId}/tasks`, tasksSchema),
    refetchInterval: refreshInterval,
  });

/** A task with its subtasks. */
export const goalQuery = (id: string) =>
  queryOptions({
    queryKey: ['tasks', 'goal', id],
    queryFn: () => api(`/tasks/${id}`, taskWithSubtasksSchema),
    refetchInterval: refreshInterval,
  });

export const candidatesQuery = (id: string) =>
  queryOptions({
    queryKey: ['tasks', 'candidates', id],
    queryFn: () => api(`/tasks/${id}/candidates`, candidatesSchema),
  });

export const archivePage = (offset: number) => api(`/archive?offset=${offset}`, taskPageSchema);

const view = (name: 'today' | 'planned') =>
  queryOptions({
    queryKey: ['tasks', name],
    queryFn: () =>
      api(`/${name}?${new URLSearchParams({ timeZone: deviceTimeZone() })}`, tasksSchema),
    refetchInterval: refreshInterval,
  });
export const todayQuery = view('today');
export const plannedQuery = view('planned');

export const doneTodayQuery = queryOptions({
  queryKey: ['tasks', 'done-today'],
  queryFn: () =>
    api(`/today/done?${new URLSearchParams({ timeZone: deviceTimeZone() })}`, doneTodaySchema),
  refetchInterval: refreshInterval,
});

export const assignedQuery = queryOptions({
  queryKey: ['tasks', 'assigned'],
  queryFn: () => api('/assigned', tasksSchema),
  refetchInterval: refreshInterval,
});

export const flaggedQuery = queryOptions({
  queryKey: ['tasks', 'flagged'],
  queryFn: () => api('/flagged', tasksSchema),
  refetchInterval: refreshInterval,
});

export const tagsQuery = (listId: string) =>
  queryOptions({
    queryKey: ['tasks', 'tags', listId],
    queryFn: () => api(`/lists/${listId}/tags`, tagsSchema),
  });

export const searchQuery = (q: string, archive: boolean) =>
  queryOptions({
    queryKey: ['tasks', 'search', q, archive],
    queryFn: () =>
      api(`/search?${new URLSearchParams({ q, archive: String(archive) })}`, taskPageSchema),
    enabled: q !== '',
    // Keeps the last results on screen while typing on.
    placeholderData: (previous) => previous,
  });

export const trashQuery = queryOptions({
  queryKey: ['tasks', 'trash'],
  queryFn: () => api('/trash', trashSchema),
});

export async function createTask(task: NewTask) {
  const { id } = await api('/tasks', taskSchema, { method: 'POST', body: task });
  announceArrival(id);
  await refreshTasks();
}

/** Runs once a change is saved and before the views show it. The answer runs after that. */
type BeforeRefresh = () => Promise<() => void>;

export async function updateTask(id: string, change: TaskChange, saved?: BeforeRefresh) {
  const task = await api(`/tasks/${id}`, taskSchema, { method: 'PATCH', body: change });
  const finish = await saved?.();
  await refreshTasks();
  finish?.();
  // Nobody waits for the answer, because the change itself is done.
  if (change.status === 'done' && task.parent?.ready) void askIfReady(task.parent);
  return task;
}

/** After the last open subtask. A goal is never completed without this answer. */
async function askIfReady({ id, title, status }: NonNullable<Task['parent']>) {
  const ready = await ask({
    title: t('goal.readyTitle'),
    text: t('goal.readyText', { title }),
    yes: t('goal.readyYes'),
    no: t('goal.readyNo'),
  });
  if (!ready) return;
  const saved = await setStatus(id, { status: 'done' }, t('goal.done'), { status });
  if (saved) celebrate(title);
}

/** Names what has to be done first, as long as that is open. */
export function blockedText({ status, after }: Task) {
  const open = after.filter(({ done }) => !done).map(({ title }) => t('task.quoted', { title }));
  return status !== 'done' && open.length > 0
    ? t('task.afterNamed', { titles: open.join(', ') })
    : '';
}

export const hasOpenSubtasks = ({ subtasks }: Task) => subtasks.done < subtasks.total;

export function askForSubtasks({ subtasks: { done, total } }: Task) {
  const open = total - done;
  return ask({
    title: t('goal.completeAllTitle'),
    text: t('goal.completeAllText', { count: open }),
    yes: t('goal.completeAllYes'),
    no: t('common.cancel'),
  });
}

export async function orderTasks(listId: string, order: Order) {
  await api(`/lists/${listId}/tasks/order`, tasksSchema, { method: 'POST', body: order });
  await refreshAll();
}

export async function orderSubtasks(goalId: string, { ids }: Order) {
  const body = { ids };
  await api(`/tasks/${goalId}/subtasks/order`, tasksSchema, { method: 'POST', body });
  await refreshTasks();
}

export async function restoreTask(id: string) {
  await api(`/trash/tasks/${id}/restore`, z.unknown(), { method: 'POST' });
  await refreshTasks();
}

const report = (error: unknown) => showToast({ text: errorText(error) });

export async function deleteTask(id: string) {
  await api(`/tasks/${id}`, z.unknown(), { method: 'DELETE' });
  await refreshTasks();
  showToast({
    text: t('task.deleted'),
    action: { label: t('common.undo'), run: () => void restoreTask(id).catch(report) },
  });
}

type RowExit = BeforeRefresh | undefined;

/** Sets the status right away and offers the way back. The answer tells whether it worked. */
async function setStatus(
  id: string,
  change: TaskChange,
  text: string,
  before: TaskChange,
  leave?: RowExit,
): Promise<boolean> {
  const undo = () => void updateTask(id, before).catch(report);
  try {
    await updateTask(id, change, async () => {
      showToast({ text, action: { label: t('common.undo'), run: undo } });
      return (await leave?.()) ?? (() => undefined);
    });
    return true;
  } catch (error) {
    report(error);
    return false;
  }
}

/** Checks a task off or opens it again. With `leave`, its row says goodbye first. */
export async function toggleDone(task: Task, canEdit: boolean, leave?: RowExit) {
  const reason = blockedText(task);
  if (reason) return showToast({ text: reason });
  if (task.status === 'done') {
    // Opening a goal also opens what was completed with it, so the way back completes that again.
    const isGoal = canEdit && task.subtasks.total > 0;
    const before: TaskChange = { status: 'done', ...(isGoal ? { completeSubtasks: true } : {}) };
    return setStatus(task.id, { status: 'open' }, t('task.reopened'), before, leave);
  }
  // Without the right to edit, the server refuses and says why.
  const asks = canEdit && hasOpenSubtasks(task);
  if (asks && !(await askForSubtasks(task))) return undefined;
  const change: TaskChange = { status: 'done', ...(asks ? { completeSubtasks: true } : {}) };
  return setStatus(task.id, change, t('status.done'), { status: task.status }, leave);
}
