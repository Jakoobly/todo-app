import { queryOptions } from '@tanstack/react-query';
import { z } from 'zod';
import { attachmentsSchema, type NewLink } from '../../shared/attachments.ts';
import { api } from '../api/client.ts';
import { refreshInterval } from '../lists/queries.ts';
import { refreshTasks } from '../tasks/queries.ts';
import { prepareImage } from './prepareImage.ts';

export const attachmentsQuery = (taskId: string) =>
  queryOptions({
    queryKey: ['tasks', 'attachments', taskId],
    queryFn: () => api(`/tasks/${taskId}/attachments`, attachmentsSchema),
    refetchInterval: refreshInterval,
  });

export async function addImage(taskId: string, file: File) {
  const { image, preview } = await prepareImage(file);
  const body = new FormData();
  // Without the original name, which may say more than it should.
  body.append('image', image, 'image');
  body.append('preview', preview, 'preview');
  await api(`/tasks/${taskId}/images`, z.unknown(), { method: 'POST', body });
  await refreshTasks();
}

/** "example.org" is enough, the rest is added. */
export const completeUrl = (text: string) => {
  const url = text.trim();
  return /^[a-z][a-z\d+.-]*:/i.test(url) && !/^[^/]+:\d/.test(url) ? url : `https://${url}`;
};

export async function addLink(taskId: string, { url, title }: NewLink) {
  const body = { url: completeUrl(url), title };
  await api(`/tasks/${taskId}/links`, z.unknown(), { method: 'POST', body });
  await refreshTasks();
}

export async function removeAttachment(id: string) {
  await api(`/attachments/${id}`, z.unknown(), { method: 'DELETE' });
  await refreshTasks();
}
