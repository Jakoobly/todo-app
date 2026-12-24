import { queryOptions } from '@tanstack/react-query';
import { z } from 'zod';
import {
  taskPageSchema,
  type NewTask,
  type Task,
  type TaskChange,
  taskSchema,
  tasksSchema,
  trashSchema,
} from '../../shared/tasks.ts';
import { api, errorText } from '../api/client.ts';
import { queryClient } from '../auth/queries.ts';
import { refreshInterval } from '../lists/queries.ts';
import { deviceTimeZone } from './dueText.ts';
import { showToast } from '../ui/Toast.tsx';

// Every key starts with "tasks", so one change refreshes all views.
export const refreshTasks = () => queryClient.invalidateQueries({ queryKey: ['tasks'] });

export const tasksQuery = (listId: string) =>
  queryOptions({
    queryKey: ['tasks', 'list', listId],
    queryFn: () => api(`/lists/${listId}/tasks`, tasksSchema),
    refetchInterval: refreshInterval,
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
  return task;
}

export async function orderTasks(listId: string, ids: string[]) {
  await api(`/lists/${listId}/tasks/order`, tasksSchema, { method: 'POST', body: { ids } });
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
    text: 'Aufgabe gelöscht',
    action: { label: 'Rückgängig', run: () => void restoreTask(id).catch(report) },
  });
}

/** Checks a task off or opens it again. Both can be undone right away. */
export async function toggleDone(task: Task) {
  const done = task.status === 'done';
  try {
    await updateTask(task.id, { status: done ? 'open' : 'done' });
    showToast({
      text: done ? 'Wieder offen' : 'Erledigt',
      action: {
        label: 'Rückgängig',
        run: () => void updateTask(task.id, { status: task.status }).catch(report),
      },
    });
  } catch (error) {
    report(error);
  }
}
