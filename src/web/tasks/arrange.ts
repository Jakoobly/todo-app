import type { Heading, Order } from '../../shared/lists.ts';
import type { Task } from '../../shared/tasks.ts';
import { linesOf } from '../lists/moves.ts';

export type Place = {
  task: Task;
  /** How many tasks it hangs below. 0 means that it stands on its own. */
  depth: number;
  /** The row right above is the only thing it still waits for. */
  followsDirectly: boolean;
};

const openBefore = ({ after }: Task) => after.filter(({ done }) => !done);

const comparePaths = (a: number[], b: number[]) => {
  const index = a.findIndex((step, position) => step !== b[position]);
  // Without a difference one path continues the other, and the longer one comes later.
  return index === -1 || index >= b.length
    ? a.length - b.length
    : (a[index] ?? 0) - (b[index] ?? 0);
};

/**
 * Puts every waiting task below the one it waits for, as long as both are open and in the same
 * section. With several of them it hangs below the last one, so that it always comes after all.
 */
export function arrange(tasks: Task[]): Place[] {
  const indexes = new Map(tasks.map(({ id }, index) => [id, index]));
  // The positions from the top task down to this one. The server refuses circles.
  const paths = new Map<string, number[]>();
  const pathOf = (task: Task): number[] => {
    const known = paths.get(task.id);
    if (known) return known;
    const above = task.status === 'done' ? [] : openBefore(task);
    const last = above
      .flatMap(({ id }) => tasks[indexes.get(id) ?? -1] ?? [])
      .filter(({ sectionId }) => sectionId === task.sectionId)
      .map(pathOf)
      .toSorted(comparePaths)
      .at(-1);
    const path = [...(last ?? []), indexes.get(task.id) ?? 0];
    paths.set(task.id, path);
    return path;
  };
  return tasks
    .map((task) => ({ task, path: pathOf(task) }))
    .toSorted((a, b) => comparePaths(a.path, b.path))
    .map(({ task, path }, index, all) => {
      const [only, ...others] = openBefore(task);
      const above = all[index - 1]?.task.id;
      return {
        task,
        depth: path.length - 1,
        followsDirectly:
          path.length > 1 && others.length === 0 && only !== undefined && only.id === above,
      };
    });
}

/** The tasks as they will be once the server knows this order. New ones follow at the end. */
export function applyOrder(tasks: Task[], { ids, under = {} }: Order): Task[] {
  const indexes = new Map(ids.map((id, index) => [id, index]));
  return tasks
    .map((task) => {
      const sectionId = under[task.id];
      return sectionId === undefined ? task : { ...task, sectionId };
    })
    .toSorted((a, b) => (indexes.get(a.id) ?? ids.length) - (indexes.get(b.id) ?? ids.length));
}

/** Everything that can be moved in a list, in the order in which it is shown. */
export const taskLines = (tasks: Task[], headings: Heading[]) =>
  linesOf(
    arrange(tasks).map(({ task: { id, title, sectionId }, depth }) => ({
      id,
      title,
      headingId: sectionId,
      depth,
    })),
    headings,
  );
