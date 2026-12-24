import { History, ListTree, MessageCircle } from 'lucide-react';
import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { maxLevel, type Task } from '../../shared/tasks.ts';
import { CommentsSheet } from '../comments/CommentsSheet.tsx';
import { HistorySheet } from '../history/HistorySheet.tsx';
import { ActionRow, DetailGroup } from '../ui/DetailRow.tsx';
import { useLeave } from '../ui/FormSheet.tsx';
import { isGoal, progressText } from './Progress.tsx';
import { useRights } from './useRights.ts';

/** What belongs to a task but is saved on its own, each in a sheet or page of its own. */
export function TaskExtras({ task }: { task: Task }) {
  const [open, setOpen] = useState<'comments' | 'history'>();
  const leave = useLeave();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const { list, canEdit } = useRights(task);
  const close = () => setOpen(undefined);
  const goalPath = `/aufgaben/${task.id}`;
  const canBecomeGoal = canEdit && !task.repeat && task.level < maxLevel;

  return (
    <>
      <DetailGroup>
        {pathname !== goalPath && (isGoal(task) || canBecomeGoal) && (
          <ActionRow
            icon={ListTree}
            label="Untertickets"
            value={isGoal(task) ? progressText(task.subtasks) : ''}
            opens="page"
            onClick={() => leave(() => void navigate(goalPath))}
          />
        )}
        <ActionRow
          icon={MessageCircle}
          label="Kommentare"
          value={task.commentCount > 0 ? String(task.commentCount) : ''}
          onClick={() => setOpen('comments')}
        />
        {(list?.members.length ?? 0) > 1 && (
          <ActionRow icon={History} label="Verlauf" onClick={() => setOpen('history')} />
        )}
      </DetailGroup>
      {open === 'comments' && <CommentsSheet task={task} canWrite={canEdit} onClose={close} />}
      {open === 'history' && <HistorySheet path={`/tasks/${task.id}`} onClose={close} />}
    </>
  );
}
