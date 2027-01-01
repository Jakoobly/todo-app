import type { Due } from '../../shared/due.ts';
import type { List, Member } from '../../shared/lists.ts';
import type { Task, TaskChange } from '../../shared/tasks.ts';
import { shiftDate } from '../ui/calendar.ts';
import { deviceTimeZone } from './dueText.ts';
import { addTags } from './tagDraft.ts';
import { repeatDraftOf, repeatOf } from './repeatDraft.ts';

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/** A task as form fields: everything is text, and empty means "not set". */
export const draftOf = ({
  title,
  notes,
  priority,
  status,
  place,
  listId,
  due,
  repeat,
  assigneeId,
  sectionId,
  icon,
  flagged,
  tags,
  after,
}: Task) => ({
  title,
  notes,
  priority,
  status,
  place,
  listId,
  assigneeId: assigneeId ?? '',
  sectionId: sectionId ?? '',
  date: due?.date ?? '',
  time: due?.time ?? '',
  endDate: due?.end?.date ?? '',
  endTime: due?.end?.time ?? '',
  repeat: repeatDraftOf(repeat),
  icon,
  flagged,
  tags,
  /** Typed, but not added to the tags yet. */
  tagText: '',
  after: after.map(({ id }) => id),
});
export type Draft = ReturnType<typeof draftOf>;

/**
 * Another list. Whoever takes care of the task comes along if they take part there too. In private
 * lists that is always the owner, which says nothing about a shared one.
 */
export function moveList(task: Task, draft: Draft, from: Member[], to: List | undefined) {
  const listId = to?.id ?? task.listId;
  if (listId === task.listId) {
    return { listId, sectionId: task.sectionId ?? '', assigneeId: task.assigneeId ?? '' };
  }
  const members = to?.members ?? [];
  const stays =
    from.length > 1 && members.length > 1 && members.some(({ id }) => id === draft.assigneeId);
  return { listId, sectionId: '', assigneeId: stays ? draft.assigneeId : '' };
}

const noonOf = (date: string) => Date.parse(`${date}T12:00:00Z`);

/** Another day for the beginning. The end keeps its distance, or postponing would be refused. */
export function moveDate(
  { date: before, endDate }: Pick<Draft, 'date' | 'endDate'>,
  date: string,
): Pick<Draft, 'date' | 'endDate'> {
  if (!date || !endDate) return { date, endDate };
  // Without a day before there is no distance. An end that no longer fits goes back to the same day.
  if (!before) return { date, endDate: endDate < date ? '' : endDate };
  const days = Math.round((noonOf(date) - noonOf(before)) / (24 * 60 * 60_000));
  return { date, endDate: shiftDate(endDate, days) };
}

function dueOf({ date, time, endDate, endTime }: Draft, timeZone: string): Due | null {
  if (!date) return null;
  const end = time && endTime ? { date: endDate || date, time: endTime } : null;
  return { date, time: time || null, timeZone, end };
}

/** Only the fields that differ, so that changes from another device to other fields survive. */
export function changesOf(task: Task, draft: Draft): TaskChange {
  const { title, notes, priority, status, place, listId, assigneeId, sectionId } = draft;
  // An existing task keeps its time zone, even when it is edited while travelling.
  const due = dueOf(draft, task.due?.timeZone ?? deviceTimeZone());
  const repeat = due && repeatOf(draft.repeat);
  const next = {
    title: title.trim(),
    notes,
    priority,
    status,
    place: place.trim(),
    listId,
    assigneeId: assigneeId || null,
    sectionId: sectionId || null,
    icon: draft.icon,
    flagged: draft.flagged,
    tags: addTags(draft.tags, draft.tagText),
    due,
    repeat,
  };
  const changes: TaskChange = Object.fromEntries(
    Object.entries(next).filter(([key, value]) => !same(value, task[key as keyof typeof next])),
  );
  // In private lists the server does not know an assignee, so what is shown here has to be sent.
  if (listId !== task.listId) changes.assigneeId = next.assigneeId;
  // A task that moves only leaves its predecessors behind.
  const afterBefore = task.after.map(({ id }) => id);
  if (listId === task.listId && !same(draft.after.toSorted(), afterBefore.toSorted())) {
    changes.after = draft.after;
  }
  return changes;
}
