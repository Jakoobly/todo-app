import type { Task } from './tasks.ts';

export type Urgency = 'overdue' | 'soon' | 'done';

const day = 24 * 60 * 60_000;

/** The local calendar date as "YYYY-MM-DD". */
export const localDate = (date: Date): string =>
  [
    // While someone types a year, there are also dates such as 0002-01-05.
    String(date.getFullYear()).padStart(4, '0'),
    ...[date.getMonth() + 1, date.getDate()].map((part) => String(part).padStart(2, '0')),
  ].join('-');

/** Which colored mark a task gets. Undefined means none. */
export function urgencyOf(
  task: Pick<Task, 'status' | 'due' | 'dueAt' | 'overdueAt'>,
  now = new Date(),
): Urgency | undefined {
  if (task.status === 'done') return 'done';
  if (!task.due || !task.dueAt || !task.overdueAt) return undefined;
  if (now >= new Date(task.overdueAt)) return 'overdue';
  const isSoon = new Date(task.dueAt).getTime() - now.getTime() <= day;
  // A day can have 25 hours, so today counts by its date.
  return isSoon || task.due.date === localDate(now) ? 'soon' : undefined;
}
