import { Goal, History, ListTree, MessageCircle, Paperclip } from 'lucide-react';
import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { maxLevel, type Task } from '../../shared/tasks.ts';
import { AttachmentsSheet } from '../attachments/AttachmentsSheet.tsx';
import { CommentsSheet } from '../comments/CommentsSheet.tsx';
import { HistorySheet } from '../history/HistorySheet.tsx';
import { t } from '../i18n/language.ts';
import { ActionRow, DetailGroup } from '../ui/DetailRow.tsx';
import { useLeave } from '../ui/FormSheet.tsx';
import { isGoal, progressText } from './Progress.tsx';
import { useRights } from './useRights.ts';

/** What belongs to a task but is saved on its own, each in a sheet or page of its own. */
export function TaskExtras({ task }: { task: Task }) {
  const [open, setOpen] = useState<'attachments' | 'comments' | 'history'>();
  const leave = useLeave();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const { list, canEdit } = useRights(task);
  const close = () => setOpen(undefined);
  const parentPath = task.parent && `/aufgaben/${task.parent.id}`;
  const goalPath = `/aufgaben/${task.id}`;
  const canBecomeGoal = canEdit && !task.repeat && task.level < maxLevel;

  return (
    <>
      <DetailGroup>
        {parentPath && pathname !== parentPath && (
          <ActionRow
            icon={Goal}
            label={t('goal.goal')}
            value={task.parent?.title ?? ''}
            opens="page"
            onClick={() => leave(() => void navigate(parentPath))}
          />
        )}
        {pathname !== goalPath && (isGoal(task) || canBecomeGoal) && (
          <ActionRow
            icon={ListTree}
            label={t('goal.subtasks')}
            value={isGoal(task) ? progressText(task.subtasks) : ''}
            opens="page"
            onClick={() => leave(() => void navigate(goalPath))}
          />
        )}
        <ActionRow
          icon={Paperclip}
          label={t('attachments.title')}
          value={task.attachmentCount > 0 ? String(task.attachmentCount) : ''}
          onClick={() => setOpen('attachments')}
        />
        <ActionRow
          icon={MessageCircle}
          label={t('comments.title')}
          value={task.commentCount > 0 ? String(task.commentCount) : ''}
          onClick={() => setOpen('comments')}
        />
        {(list?.members.length ?? 0) > 1 && (
          <ActionRow icon={History} label={t('history.title')} onClick={() => setOpen('history')} />
        )}
      </DetailGroup>
      {open === 'attachments' && <AttachmentsSheet task={task} canEdit={canEdit} onClose={close} />}
      {open === 'comments' && <CommentsSheet task={task} canWrite={canEdit} onClose={close} />}
      {open === 'history' && <HistorySheet path={`/tasks/${task.id}`} onClose={close} />}
    </>
  );
}
