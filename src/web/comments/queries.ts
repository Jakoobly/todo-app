import { queryOptions } from '@tanstack/react-query';
import { type Comment, commentsSchema } from '../../shared/comments.ts';
import { api } from '../api/client.ts';
import { queryClient } from '../auth/queries.ts';
import { refreshInterval } from '../lists/queries.ts';
import { refreshTasks } from '../tasks/queries.ts';

export const commentsQuery = (taskId: string) =>
  queryOptions({
    queryKey: ['tasks', 'comments', taskId],
    queryFn: () => api(`/tasks/${taskId}/comments`, commentsSchema),
    refetchInterval: refreshInterval,
  });

/** The answer already contains the new conversation. The rest only refreshes the numbers. */
async function show(taskId: string, answer: Promise<Comment[]>) {
  queryClient.setQueryData(commentsQuery(taskId).queryKey, await answer);
  await refreshTasks();
}

export const addComment = (taskId: string, text: string) =>
  show(
    taskId,
    api(`/tasks/${taskId}/comments`, commentsSchema, { method: 'POST', body: { text } }),
  );

export const editComment = (taskId: string, id: string, text: string) =>
  show(taskId, api(`/comments/${id}`, commentsSchema, { method: 'PATCH', body: { text } }));

export const deleteComment = (taskId: string, id: string) =>
  show(taskId, api(`/comments/${id}`, commentsSchema, { method: 'DELETE' }));
