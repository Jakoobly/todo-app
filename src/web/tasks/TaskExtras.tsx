import { useQuery } from '@tanstack/react-query';
import { History, MessageCircle } from 'lucide-react';
import { useState } from 'react';
import type { Task } from '../../shared/tasks.ts';
import { CommentsSheet } from '../comments/CommentsSheet.tsx';
import { HistorySheet } from '../history/HistorySheet.tsx';
import { listsQuery } from '../lists/queries.ts';
import { ActionRow, DetailGroup } from '../ui/DetailRow.tsx';

type TaskExtrasProps = { task: Task; canEdit: boolean };

/** What belongs to a task but is saved on its own, each in a sheet of its own. */
export function TaskExtras({ task, canEdit }: TaskExtrasProps) {
  const [open, setOpen] = useState<'comments' | 'history'>();
  const { data: lists = [] } = useQuery(listsQuery);
  const isShared = (lists.find(({ id }) => id === task.listId)?.members.length ?? 0) > 1;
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
        {isShared && (
          <ActionRow icon={History} label="Verlauf" onClick={() => setOpen('history')} />
        )}
      </DetailGroup>
      {open === 'comments' && <CommentsSheet task={task} canWrite={canEdit} onClose={close} />}
      {open === 'history' && <HistorySheet path={`/tasks/${task.id}`} onClose={close} />}
    </>
  );
}
