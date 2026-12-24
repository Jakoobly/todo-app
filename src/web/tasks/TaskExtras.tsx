import { MessageCircle } from 'lucide-react';
import { useState } from 'react';
import type { Task } from '../../shared/tasks.ts';
import { CommentsSheet } from '../comments/CommentsSheet.tsx';
import { ActionRow, DetailGroup } from '../ui/DetailRow.tsx';

type TaskExtrasProps = { task: Task; canEdit: boolean };

/** What belongs to a task but is saved on its own, each in a sheet of its own. */
export function TaskExtras({ task, canEdit }: TaskExtrasProps) {
  const [open, setOpen] = useState<'comments'>();
  const close = () => setOpen(undefined);

  return (
    <>
      <DetailGroup>
        <ActionRow
          icon={MessageCircle}
          label="Kommentare"
          value={task.commentCount > 0 ? String(task.commentCount) : ''}
          onClick={() => setOpen('comments')}
        />
      </DetailGroup>
      {open === 'comments' && <CommentsSheet task={task} canWrite={canEdit} onClose={close} />}
    </>
  );
}
