import type { Priority, Status } from '../../shared/tasks.ts';

export const statusLabels: Record<Status, string> = {
  open: 'Offen',
  in_progress: 'In Arbeit',
  waiting: 'Wartet',
  done: 'Erledigt',
};

export const priorityLabels: Record<Priority, string> = {
  none: 'Keine',
  low: 'Niedrig',
  medium: 'Mittel',
  high: 'Hoch',
};

export const optionsOf = <T extends string>(labels: Record<T, string>) =>
  (Object.keys(labels) as T[]).map((value) => ({ value, label: labels[value] }));
