import { useQuery } from '@tanstack/react-query';
import { ListTree, SlidersHorizontal } from 'lucide-react';
import { useState } from 'react';
import { useNavigate, useParams } from 'react-router';
import type { TaskWithSubtasks } from '../../shared/tasks.ts';
import { ApiError, errorText } from '../api/client.ts';
import { t } from '../i18n/language.ts';
import { Page } from '../layout/Page.tsx';
import { listsQuery } from '../lists/queries.ts';
import { NotFoundPage } from '../pages/NotFoundPage.tsx';
import { Button } from '../ui/Button.tsx';
import { EmptyState, ErrorMessage, Loading } from '../ui/Feedback.tsx';
import { CheckButton } from './CheckButton.tsx';
import { isGoal, ProgressBar, progressText } from './Progress.tsx';
import { QuickAdd } from './QuickAdd.tsx';
import { goalQuery } from './queries.ts';
import { TaskDetails } from './TaskDetails.tsx';
import { TaskList } from './TaskList.tsx';
import { useRights } from './useRights.ts';

export function GoalPage() {
  const { id = '' } = useParams();
  const { data, error, isPending, refetch } = useQuery(goalQuery(id));

  if (error instanceof ApiError && error.status === 404) return <NotFoundPage />;
  if (data) return <Goal key={id} {...data} />;
  if (isPending) return <Loading />;
  return <ErrorMessage onRetry={() => void refetch()}>{errorText(error)}</ErrorMessage>;
}

function Goal({ task, subtasks }: TaskWithSubtasks) {
  const navigate = useNavigate();
  const { data: lists = [] } = useQuery(listsQuery);
  const { canEdit } = useRights(task);
  const [open, setOpen] = useState(false);
  const back = task.parent
    ? { to: `/aufgaben/${task.parent.id}`, label: task.parent.title }
    : {
        to: `/listen/${task.listId}`,
        label: lists.find(({ id }) => id === task.listId)?.name ?? t('task.list'),
      };

  return (
    <Page
      title={task.title}
      back={back}
      action={
        <Button
          variant="plain"
          aria-label={t('task.details')}
          aria-haspopup="dialog"
          onClick={() => setOpen(true)}
        >
          <SlidersHorizontal aria-hidden size={22} />
        </Button>
      }
    >
      <div className="space-y-3">
        {isGoal(task) && (
          <div className="flex min-h-14 items-center gap-3 rounded-card bg-surface shadow-card px-4 py-2">
            <CheckButton task={task} />
            <div className="min-w-0 flex-1">
              <p className="text-sm text-secondary">{progressText(task.subtasks)}</p>
              <ProgressBar {...task.subtasks} />
            </div>
          </div>
        )}
        {subtasks.length > 0 && <TaskList tasks={subtasks} contains="all" />}
        {subtasks.length === 0 && (
          <EmptyState icon={ListTree} title={t('goal.empty')}>
            {t('goal.emptyText')}
          </EmptyState>
        )}
        {canEdit && (
          <QuickAdd listId={task.listId} parentId={task.id} label={t('task.newSubtask')} />
        )}
      </div>
      {open && (
        <TaskDetails
          task={task}
          onClose={() => setOpen(false)}
          onDeleted={() => void navigate(back.to, { replace: true })}
        />
      )}
    </Page>
  );
}
