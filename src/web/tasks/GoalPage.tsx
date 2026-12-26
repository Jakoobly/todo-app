import { useQuery } from '@tanstack/react-query';
import { ListTree, SlidersHorizontal } from 'lucide-react';
import { useState } from 'react';
import { useNavigate, useParams } from 'react-router';
import type { Order } from '../../shared/lists.ts';
import type { TaskWithSubtasks } from '../../shared/tasks.ts';
import { ApiError, errorText } from '../api/client.ts';
import { t } from '../i18n/language.ts';
import { Page } from '../layout/Page.tsx';
import { OrderSheet } from '../lists/OrderSheet.tsx';
import { listsQuery } from '../lists/queries.ts';
import { NotFoundPage } from '../pages/NotFoundPage.tsx';
import { Button } from '../ui/Button.tsx';
import { EmptyState, ErrorMessage, Loading } from '../ui/Feedback.tsx';
import { taskLines } from './arrange.ts';
import { CheckButton } from './CheckButton.tsx';
import { isGoal, ProgressBar, progressText } from './Progress.tsx';
import { QuickAdd } from './QuickAdd.tsx';
import { goalQuery, orderSubtasks } from './queries.ts';
import { SortButton } from './SortButton.tsx';
import { TaskDetails } from './TaskDetails.tsx';
import { TaskList } from './TaskList.tsx';
import { useDragOrder } from './useDragOrder.ts';
import { useRights } from './useRights.ts';

export function GoalPage() {
  const { id = '' } = useParams();
  const { data, error, isPending, refetch } = useQuery(goalQuery(id));

  if (error instanceof ApiError && error.status === 404) return <NotFoundPage />;
  if (data) return <Goal key={id} {...data} />;
  if (isPending) return <Loading />;
  return <ErrorMessage onRetry={() => void refetch()}>{errorText(error)}</ErrorMessage>;
}

function Goal({ task, subtasks: saved }: TaskWithSubtasks) {
  const navigate = useNavigate();
  const { data: lists = [] } = useQuery(listsQuery);
  const { canEdit } = useRights(task);
  const [open, setOpen] = useState<'details' | 'order'>();
  const close = () => setOpen(undefined);
  const save = (order: Order) => orderSubtasks(task.id, order);
  const { area, tasks: subtasks } = useDragOrder({ tasks: saved, enabled: canEdit, save });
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
          onClick={() => setOpen('details')}
        >
          <SlidersHorizontal aria-hidden size={22} />
        </Button>
      }
    >
      <div ref={area} data-sortable={canEdit || undefined} className="relative space-y-3">
        {canEdit && subtasks.length > 1 && <SortButton onClick={() => setOpen('order')} />}
        {isGoal(task) && (
          <div className="flex min-h-14 items-center gap-3 rounded-card bg-surface shadow-card px-4 py-2">
            <CheckButton task={task} />
            <div className="min-w-0 flex-1">
              <p className="text-sm text-secondary">{progressText(task.subtasks)}</p>
              <ProgressBar {...task.subtasks} />
            </div>
          </div>
        )}
        {subtasks.length > 0 && <TaskList tasks={subtasks} contains="all" linked />}
        {subtasks.length === 0 && (
          <EmptyState icon={ListTree} title={t('goal.empty')}>
            {t('goal.emptyText')}
          </EmptyState>
        )}
        {canEdit && (
          <QuickAdd listId={task.listId} parentId={task.id} label={t('task.newSubtask')} docked />
        )}
      </div>
      {open === 'order' && (
        <OrderSheet lines={taskLines(subtasks, [])} save={save} onClose={close} />
      )}
      {open === 'details' && (
        <TaskDetails
          task={task}
          onClose={close}
          onDeleted={() => void navigate(back.to, { replace: true })}
        />
      )}
    </Page>
  );
}
