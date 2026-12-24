import { expect } from 'vitest';
import { listsSchema, type ShareRole } from '../../shared/lists.ts';
import { type NewTask, type TaskChange, taskSchema, tasksSchema } from '../../shared/tasks.ts';
import { createTestApp } from './app.ts';

/** An app with three members who each have their first list. */
export async function setupPeople() {
  const app = createTestApp();

  async function person(name: string) {
    const { id: personId, cookie } = await app.member(name);
    const send = (method: string, path: string, body?: unknown) =>
      app.request(`/api${path}`, { method, cookie, body });
    const lists = listsSchema.parse(await (await send('GET', '/lists')).json());
    const listId = lists[0]?.id ?? '';
    return {
      id: personId,
      name,
      send,
      listId,
      lists: async () => listsSchema.parse(await (await send('GET', '/lists')).json()),
      /** Shares the first list, or another one. */
      share: async (other: { id: string }, role: ShareRole, list = listId) => {
        const body = { userId: other.id, role };
        expect((await send('POST', `/lists/${list}/members`, body)).status).toBe(201);
      },
      add: async (task: Omit<NewTask, 'listId'> & { listId?: string }) => {
        const response = await send('POST', '/tasks', { listId, ...task });
        expect(response.status).toBe(201);
        return taskSchema.parse(await response.json());
      },
      change: (id: string, change: TaskChange) => send('PATCH', `/tasks/${id}`, change),
      /** Open tasks of a list. */
      tasks: async (id = listId) =>
        tasksSchema.parse(await (await send('GET', `/lists/${id}/tasks`)).json()),
    };
  }

  return {
    ...app,
    alex: await person('Alex'),
    bea: await person('Bea'),
    cleo: await person('Cleo'),
  };
}

export type TestPerson = Awaited<ReturnType<typeof setupPeople>>['alex'];
