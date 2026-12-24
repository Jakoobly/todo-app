import { queryOptions } from '@tanstack/react-query';
import { z } from 'zod';
import {
  candidatesSchema,
  tagsSchema,
  taskPageSchema,
  type NewTask,
  type Status,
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
import { refreshAll, refreshInterval } from '../lists/queries.ts';
import { deviceTimeZone } from './dueText.ts';
import { ask } from '../ui/Question.tsx';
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
  await api('/tasks', taskSchema, { method: 'POST', body: task });
  await refreshTasks();
}

export async function updateTask(id: string, change: TaskChange) {
  const task = await api(`/tasks/${id}`, taskSchema, { method: 'PATCH', body: change });
  await refreshTasks();
  // Nobody waits for the answer, because the change itself is done.
  if (change.status === 'done' && task.parent?.ready) void askIfReady(task.parent);
  return task;
}

/** After the last open subtask. A goal is never completed without this answer. */
async function askIfReady({ id, title, status }: NonNullable<Task['parent']>) {
  const ready = await ask({
    title: 'Ist das Ziel fertig?',
    text: `Alle Untertickets von „${title}“ sind erledigt.`,
    yes: 'Ziel abschließen',
    no: 'Noch nicht',
  });
  if (ready) await setStatus(id, { status: 'done' }, 'Ziel erledigt', status);
}

/** Names what has to be done first, as long as that is open. */
export function blockedText({ status, after }: Task) {
  const open = after.filter(({ done }) => !done).map(({ title }) => `„${title}“`);
  return status !== 'done' && open.length > 0 ? `Erst nach ${open.join(', ')}` : '';
}

export const hasOpenSubtasks = ({ subtasks }: Task) => subtasks.done < subtasks.total;

export function askForSubtasks({ subtasks: { done, total } }: Task) {
  const open = total - done;
  return ask({
    title: 'Untertickets mit erledigen?',
    text: open === 1 ? 'Ein Unterticket ist noch offen.' : `${open} Untertickets sind noch offen.`,
    yes: 'Alle erledigen',
    no: 'Abbrechen',
  });
}

export async function orderTasks(listId: string, order: Order) {
  await api(`/lists/${listId}/tasks/order`, tasksSchema, { method: 'POST', body: order });
  await refreshAll();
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
    text: 'Aufgabe gelöscht',
    action: { label: 'Rückgängig', run: () => void restoreTask(id).catch(report) },
  });
}

/** Sets the status right away and offers the way back. */
async function setStatus(id: string, change: TaskChange, text: string, before: Status) {
  try {
    await updateTask(id, change);
    showToast({
      text,
      action: {
        label: 'Rückgängig',
        run: () => void updateTask(id, { status: before }).catch(report),
      },
    });
  } catch (error) {
    report(error);
  }
}

/** Checks a task off or opens it again. */
export async function toggleDone(task: Task, canEdit: boolean) {
  const reason = blockedText(task);
  if (reason) return showToast({ text: reason });
  if (task.status === 'done') {
    return setStatus(task.id, { status: 'open' }, 'Wieder offen', 'done');
  }
  // Without the right to edit, the server refuses and says why.
  const asks = canEdit && hasOpenSubtasks(task);
  if (asks && !(await askForSubtasks(task))) return undefined;
  const change: TaskChange = { status: 'done', ...(asks ? { completeSubtasks: true } : {}) };
  return setStatus(task.id, change, 'Erledigt', task.status);
}
