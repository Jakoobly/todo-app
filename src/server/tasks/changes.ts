import type { Change } from '../../shared/history.ts';
import type { Task } from '../../shared/tasks.ts';

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

type Named = { sectionName: string };

const titlesOf = ({ after }: Task) => after.map(({ title }) => `„${title}“`).join(', ');

/** Everything that differs between two states of a task, for the history. */
export function changesBetween(before: Task & Named, after: Task & Named): Change[] {
  const all: Change[] = [
    { field: 'title', from: before.title, to: after.title },
    { field: 'status', from: before.status, to: after.status },
    { field: 'assignee', from: before.assigneeId, to: after.assigneeId },
    { field: 'due', from: before.due, to: after.due },
    { field: 'repeat', from: before.repeat, to: after.repeat },
    { field: 'priority', from: before.priority, to: after.priority },
    { field: 'notes', from: before.notes, to: after.notes },
    { field: 'icon', from: before.icon, to: after.icon },
    { field: 'flagged', from: before.flagged, to: after.flagged },
    { field: 'tags', from: before.tags.join(', '), to: after.tags.join(', ') },
    { field: 'place', from: before.place, to: after.place },
  ];
  if (before.parent && after.parent) {
    all.push({ field: 'goal', from: before.parent.status, to: after.parent.status });
  }
  // Only counts what this change did, because both states come from the same transaction.
  all.push({ field: 'subtasks', from: before.subtasks.done, to: after.subtasks.done });
  if (before.listId === after.listId) {
    all.push({ field: 'section', from: before.sectionName, to: after.sectionName });
    all.push({ field: 'after', from: titlesOf(before), to: titlesOf(after) });
  }
  const changes = all.filter(({ from, to }) => !same(from, to));
  return before.listId === after.listId
    ? changes
    : [{ field: 'list', from: null, to: null }, ...changes];
}
