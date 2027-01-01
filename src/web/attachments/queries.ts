import { queryOptions } from '@tanstack/react-query';
import { z } from 'zod';
import { attachmentsSchema, type NewLink } from '../../shared/attachments.ts';
import { api } from '../api/client.ts';
import { refreshInterval } from '../lists/queries.ts';
import { refreshTasks } from '../tasks/queries.ts';

export const attachmentsQuery = (taskId: string) =>
  queryOptions({
    queryKey: ['tasks', 'attachments', taskId],
    queryFn: () => api(`/tasks/${taskId}/attachments`, attachmentsSchema),
    refetchInterval: refreshInterval,
  });

/** "example.org" is enough, the rest is added. */
export const completeUrl = (text: string) => {
  const url = text.trim();
  return /^[a-z][a-z\d+.-]*:/i.test(url) && !/^[^/]+:\d/.test(url) ? url : `https://${url}`;
};

export async function addLink(taskId: string, { id, url, title }: NewLink) {
  const body = { id, url: completeUrl(url), title };
  await api(`/tasks/${taskId}/links`, z.unknown(), { method: 'POST', body });
  await refreshTasks();
}

export async function removeAttachment(id: string) {
  await api(`/attachments/${id}`, z.unknown(), { method: 'DELETE' });
  await refreshTasks();
}
