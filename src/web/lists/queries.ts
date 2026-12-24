import { queryOptions } from '@tanstack/react-query';
import { z } from 'zod';
import { groupsSchema, listSchema, listsSchema, type Order } from '../../shared/lists.ts';
import { api } from '../api/client.ts';
import { queryClient } from '../auth/queries.ts';

/** How often open pages look for changes from other devices. */
export const refreshInterval = 30_000;

export const listsQuery = queryOptions({
  queryKey: ['lists'],
  queryFn: () => api('/lists', listsSchema),
  refetchInterval: refreshInterval,
});

export const groupsQuery = queryOptions({
  queryKey: ['groups'],
  queryFn: () => api('/groups', groupsSchema),
  refetchInterval: refreshInterval,
});

const refreshLists = () =>
  Promise.all(
    [listsQuery, groupsQuery].map(({ queryKey }) => queryClient.invalidateQueries({ queryKey })),
  );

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

export async function orderLists(order: Order) {
  await api('/lists/order', listsSchema, { method: 'POST', body: order });
  await refreshLists();
}

export async function chooseGroup(listId: string, groupId: string | null) {
  await api(`/lists/${listId}/group`, listSchema, { method: 'POST', body: { groupId } });
  await refreshLists();
}

export async function createGroup(name: string) {
  await api('/groups', groupsSchema, { method: 'POST', body: { name } });
  await refreshLists();
}

export async function changeGroup(id: string, change: { name: string } | { collapsed: boolean }) {
  queryClient.setQueryData(
    groupsQuery.queryKey,
    await api(`/groups/${id}`, groupsSchema, { method: 'PATCH', body: change }),
  );
}

export async function deleteGroup(id: string) {
  await api(`/groups/${id}`, groupsSchema, { method: 'DELETE' });
  await refreshLists();
}

export async function createSection(listId: string, name: string) {
  await api(`/lists/${listId}/sections`, z.unknown(), { method: 'POST', body: { name } });
  await refreshLists();
}

export async function renameSection(listId: string, id: string, name: string) {
  await api(`/lists/${listId}/sections/${id}`, z.unknown(), { method: 'PATCH', body: { name } });
  await refreshLists();
}

export async function deleteSection(listId: string, id: string) {
  await api(`/lists/${listId}/sections/${id}`, z.unknown(), { method: 'DELETE' });
  await refreshAll();
}

export const deleteList = (id: string) => api(`/lists/${id}`, z.unknown(), { method: 'DELETE' });

export async function restoreList(id: string) {
  await api(`/trash/lists/${id}/restore`, z.unknown(), { method: 'POST' });
  await refreshAll();
}
