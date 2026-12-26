import { queryOptions } from '@tanstack/react-query';
import { z } from 'zod';
import {
  createdShareLinkSchema,
  joinedSchema,
  type List,
  type ListRole,
  shareLinkSchema,
  sharePreviewSchema,
  type ShareRole,
} from '../../shared/lists.ts';
import { contactsSchema } from '../../shared/people.ts';
import { api } from '../api/client.ts';
import { queryClient } from '../auth/queries.ts';
import { t } from '../i18n/language.ts';
import { refreshAll } from './queries.ts';

export const roleLabel = (role: ListRole) => t(`role.${role}`);

/** One short line for the overview. Empty for private lists. */
export function sharedText({ role, members }: List): string {
  if (members.length < 2) return '';
  if (role === 'owner') {
    const names = members.slice(1).map(({ name }) => name);
    return t('sharing.with', { names: names.join(', ') });
  }
  return t(role === 'view' ? 'sharing.fromViewOnly' : 'sharing.from', {
    name: members[0]?.name ?? '',
  });
}

export const contactsQuery = queryOptions({
  queryKey: ['contacts'],
  queryFn: () => api('/people', contactsSchema),
});

export const shareLinkQuery = (listId: string) =>
  queryOptions({
    queryKey: ['share-link', listId],
    queryFn: () => api(`/lists/${listId}/link`, shareLinkSchema),
  });

/** Some changes to the members also end the link. */
const refresh = (listId: string) =>
  Promise.all([refreshAll(), queryClient.invalidateQueries(shareLinkQuery(listId))]);

export async function addMember(listId: string, userId: string, role: ShareRole) {
  const body = { userId, role };
  await api(`/lists/${listId}/members`, z.unknown(), { method: 'POST', body });
  await refresh(listId);
}

export async function changeRole(listId: string, userId: string, role: ShareRole) {
  const path = `/lists/${listId}/members/${userId}`;
  await api(path, z.unknown(), { method: 'PATCH', body: { role } });
  await refresh(listId);
}

export async function removeMember(listId: string, userId: string, options = { refresh: true }) {
  await api(`/lists/${listId}/members/${userId}`, z.unknown(), { method: 'DELETE' });
  if (options.refresh) await refresh(listId);
}

export async function createShareLink(listId: string, role: ShareRole) {
  const path = `/lists/${listId}/link`;
  const link = await api(path, createdShareLinkSchema, { method: 'POST', body: { role } });
  await queryClient.invalidateQueries(shareLinkQuery(listId));
  return link;
}

export async function revokeShareLink(listId: string) {
  await api(`/lists/${listId}/link`, z.unknown(), { method: 'DELETE' });
  await queryClient.invalidateQueries(shareLinkQuery(listId));
}

export const previewShareLink = (token: string) =>
  api('/share-links/check', sharePreviewSchema, { method: 'POST', body: { token } });

export async function joinByLink(token: string) {
  const joined = await api('/share-links/join', joinedSchema, { method: 'POST', body: { token } });
  await refreshAll();
  return joined;
}
