import { type Priority, prioritySchema, type Status, statusSchema } from '../../shared/tasks.ts';
import { t } from '../i18n/language.ts';

export const statusLabel = (status: Status) => t(`status.${status}`);
export const priorityLabel = (priority: Priority) => t(`priority.${priority}`);

export const statusOptions = () =>
  statusSchema.options.map((value) => ({ value, label: statusLabel(value) }));
export const priorityOptions = () =>
  prioritySchema.options.map((value) => ({ value, label: priorityLabel(value) }));
