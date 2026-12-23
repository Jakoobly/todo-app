import { queryOptions } from '@tanstack/react-query';
import { z } from 'zod';
import { listSchema, listsSchema } from '../../shared/lists.ts';
import { api } from '../api/client.ts';
import { queryClient } from '../auth/queries.ts';

/** How often open pages look for changes from other devices. */
export const refreshInterval = 30_000;

export const listsQuery = queryOptions({
  queryKey: ['lists'],
  queryFn: () => api('/lists', listsSchema),
  refetchInterval: refreshInterval,
});

const refreshLists = () => queryClient.invalidateQueries({ queryKey: listsQuery.queryKey });

/** Lists decide which tasks are visible, so both are loaded again. */
export const refreshAll = () =>
  Promise.all([refreshLists(), queryClient.invalidateQueries({ queryKey: ['tasks'] })]);

export async function createList(name: string) {
  const list = await api('/lists', listSchema, { method: 'POST', body: { name } });
  await refreshLists();
  return list;
}

export async function renameList(id: string, name: string) {
  await api(`/lists/${id}`, listSchema, { method: 'PATCH', body: { name } });
  await refreshLists();
}

export async function orderLists(ids: string[]) {
  queryClient.setQueryData(
    listsQuery.queryKey,
    await api('/lists/order', listsSchema, { method: 'POST', body: { ids } }),
  );
}

export const deleteList = (id: string) => api(`/lists/${id}`, z.unknown(), { method: 'DELETE' });

export async function restoreList(id: string) {
  await api(`/trash/lists/${id}/restore`, z.unknown(), { method: 'POST' });
  await refreshAll();
}
