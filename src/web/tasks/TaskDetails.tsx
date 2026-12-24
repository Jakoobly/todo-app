import { useState } from 'react';
import type { Task } from '../../shared/tasks.ts';
import { TaskInfoSheet } from './TaskInfoSheet.tsx';
import { TaskSheet } from './TaskSheet.tsx';
import { useRights } from './useRights.ts';

type TaskDetailsProps = {
  task: Task;
  onClose: () => void;
  /** Without it, deleting only closes the sheet. */
  onDeleted?: () => void;
};

/** The details as a form, or just to read for those who may not edit the list. */
export function TaskDetails({ task, onClose, onDeleted = onClose }: TaskDetailsProps) {
  // The form keeps the task as it was when opened, so that a refresh cannot change it underneath.
  const [opened] = useState(task);
  const { canEdit } = useRights(task);
  if (!canEdit) return <TaskInfoSheet current={task} onClose={onClose} />;
  return <TaskSheet task={opened} current={task} onClose={onClose} onDeleted={onDeleted} />;
}
