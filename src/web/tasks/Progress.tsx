import type { Task } from '../../shared/tasks.ts';
import { t } from '../i18n/language.ts';

export const isGoal = ({ subtasks }: Task) => subtasks.total > 0;

export const progressText = ({ done, total }: Task['subtasks']) =>
  t('task.progress', { done, total });

/** Only a picture of the number, which has to stand next to it as text for screen readers. */
export const ProgressBar = ({ done, total }: Task['subtasks']) => (
  <span aria-hidden className="mt-1.5 block h-1.5 overflow-hidden rounded-full bg-subtle">
    <span
      className="block h-full progress-value rounded-full bg-primary"
      style={{ width: `${(done / total) * 100}%` }}
    />
  </span>
);
