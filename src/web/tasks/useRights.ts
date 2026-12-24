import { useQuery } from '@tanstack/react-query';
import type { Task } from '../../shared/tasks.ts';
import { useMe } from '../auth/me.ts';
import { listsQuery } from '../lists/queries.ts';

/** What the person may do with a task. The server decides, this only hides what it would refuse. */
export function useRights(task: Task) {
  const me = useMe();
  const { data: lists = [] } = useQuery(listsQuery);
  const list = lists.find(({ id }) => id === task.listId);
  // Until the lists are loaded, nothing is offered that the server might refuse.
  const canEdit = (list?.role ?? 'view') !== 'view';
  return { list, canEdit, canCheck: canEdit || task.assigneeId === me.id };
}
