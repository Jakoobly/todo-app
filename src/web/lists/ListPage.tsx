import { useMutation, useQuery } from '@tanstack/react-query';
import { Ellipsis, History, List as ListIcon, Pencil, Rows3, Trash2, Users } from 'lucide-react';
import { useState } from 'react';
import { useNavigate, useParams } from 'react-router';
import type { List } from '../../shared/lists.ts';
import type { Task } from '../../shared/tasks.ts';
import { errorText } from '../api/client.ts';
import { HistorySheet } from '../history/HistorySheet.tsx';
import { t } from '../i18n/language.ts';
import { Page } from '../layout/Page.tsx';
import { NotFoundPage } from '../pages/NotFoundPage.tsx';
import { taskLines } from '../tasks/arrange.ts';
import { orderTasks, tasksQuery } from '../tasks/queries.ts';
import { QuickAdd } from '../tasks/QuickAdd.tsx';
import { SortButton } from '../tasks/SortButton.tsx';
import { TaskList } from '../tasks/TaskList.tsx';
import { useDragOrder } from '../tasks/useDragOrder.ts';
import { Button } from '../ui/Button.tsx';
import { Dialog } from '../ui/Dialog.tsx';
import { EmptyState, ErrorMessage, Loading } from '../ui/Feedback.tsx';
import { Sheet } from '../ui/Sheet.tsx';
import { showToast } from '../ui/Toast.tsx';
import { GroupChoice } from './GroupChoice.tsx';
import { ListNameSheet } from './ListNameSheet.tsx';
import { linesOf } from './moves.ts';
import { OrderSheet } from './OrderSheet.tsx';
import { ShareSheet } from './ShareSheet.tsx';
import { TaskSection } from './TaskSection.tsx';
import {
  createSection,
  deleteList,
  listsQuery,
  refreshAll,
  renameList,
  restoreList,
} from './queries.ts';

export function ListPage() {
  const { id = '' } = useParams();
  const { data: lists, error, isPending, refetch } = useQuery(listsQuery);
  const list = lists?.find((candidate) => candidate.id === id);

  if (list) return <ListContent key={id} list={list} />;
  if (isPending) return <Loading />;
  if (error) {
    return <ErrorMessage onRetry={() => void refetch()}>{errorText(error)}</ErrorMessage>;
  }
  return <NotFoundPage />;
}

const report = (error: unknown) => showToast({ text: errorText(error) });

type Open = 'menu' | 'share' | 'history' | 'rename' | 'section' | 'order' | 'sections' | 'delete';

function ListContent({ list }: { list: List }) {
  const [open, setOpen] = useState<Open>();
  const { data, error, isPending, refetch } = useQuery(tasksQuery(list.id));
  const close = () => setOpen(undefined);
  const canEdit = list.role !== 'view';
  const { area, tasks: ordered } = useDragOrder({
    tasks: data ?? [],
    headings: list.sections,
    enabled: canEdit,
    save: (order) => orderTasks(list.id, order),
  });
  const tasks = data && ordered;
  // Also catches tasks whose section is not loaded yet, so that none is ever missing.
  const single =
    tasks?.filter(({ sectionId }) => !list.sections.some(({ id }) => id === sectionId)) ?? [];

  return (
    <Page
      title={list.name}
      action={
        <Button
          variant="plain"
          aria-label={canEdit ? t('lists.edit') : t('lists.more')}
          aria-haspopup="dialog"
          onClick={() => setOpen('menu')}
        >
          <Ellipsis aria-hidden size={22} />
        </Button>
      }
    >
      {isPending && <Loading />}
      {error && <ErrorMessage onRetry={() => void refetch()}>{errorText(error)}</ErrorMessage>}
      <div ref={area} data-sortable={canEdit || undefined} className="relative space-y-3">
        {canEdit && ordered.length + list.sections.length > 1 && (
          <SortButton onClick={() => setOpen('order')} />
        )}
        <TaskList tasks={single} linked />
        {tasks?.length === 0 && list.sections.length === 0 && !canEdit && (
          <EmptyState icon={ListIcon} title={t('lists.nothingOpen')}>
            {t('lists.nothingOpenText')}
          </EmptyState>
        )}
        {tasks && canEdit && <QuickAdd listId={list.id} docked />}
        {tasks &&
          list.sections.map((section) => (
            <TaskSection
              key={section.id}
              list={list}
              section={section}
              sort={list.sections.length > 1 ? () => setOpen('sections') : undefined}
              tasks={tasks.filter(({ sectionId }) => sectionId === section.id)}
            />
          ))}
      </div>
      <ListMenu list={list} tasks={tasks ?? []} open={open} setOpen={setOpen} close={close} />
    </Page>
  );
}

type ListMenuProps = {
  list: List;
  tasks: Task[];
  open: Open | undefined;
  setOpen: (open: Open) => void;
  close: () => void;
};

function ListMenu({ list, tasks, open, setOpen, close }: ListMenuProps) {
  const navigate = useNavigate();
  const canEdit = list.role !== 'view';
  const remove = useMutation({
    mutationFn: () => deleteList(list.id),
    onSuccess: async () => {
      await navigate('/listen', { replace: true });
      await refreshAll();
      showToast({
        text: t('lists.deleted'),
        action: { label: t('common.undo'), run: () => void restoreList(list.id).catch(report) },
      });
    },
  });

  if (open === 'rename') {
    return (
      <ListNameSheet
        title={t('common.rename')}
        name={list.name}
        save={(name) => renameList(list.id, name)}
        onClose={close}
      />
    );
  }
  if (open === 'share') return <ShareSheet list={list} onClose={close} />;
  if (open === 'history') return <HistorySheet path={`/lists/${list.id}`} onClose={close} />;
  if (open === 'order') {
    return (
      <OrderSheet
        lines={taskLines(tasks, list.sections)}
        save={(order) => orderTasks(list.id, order)}
        onClose={close}
      />
    );
  }
  if (open === 'sections') {
    return (
      <OrderSheet
        lines={linesOf([], list.sections)}
        save={(order) => orderTasks(list.id, order)}
        onClose={close}
      />
    );
  }
  if (open === 'section') {
    return (
      <ListNameSheet
        title={t('lists.newSection')}
        save={(name) => createSection(list.id, name)}
        onClose={close}
      />
    );
  }
  return (
    <>
      <Sheet open={open === 'menu'} title={list.name} onClose={close}>
        <Button className="w-full" onClick={() => setOpen('share')}>
          <Users aria-hidden size={18} />{' '}
          {list.role === 'owner' ? t('common.share') : t('sharing.members')}
        </Button>
        {list.members.length > 1 && (
          <Button className="w-full" onClick={() => setOpen('history')}>
            <History aria-hidden size={18} /> {t('history.title')}
          </Button>
        )}
        {canEdit && (
          <Button className="w-full" onClick={() => setOpen('rename')}>
            <Pencil aria-hidden size={18} /> {t('common.rename')}
          </Button>
        )}
        {canEdit && (
          <Button className="w-full" onClick={() => setOpen('section')}>
            <Rows3 aria-hidden size={18} /> {t('lists.newSection')}
          </Button>
        )}
        <GroupChoice list={list} />
        {list.role === 'owner' && (
          <Button variant="danger" className="w-full" onClick={() => setOpen('delete')}>
            <Trash2 aria-hidden size={18} /> {t('lists.delete')}
          </Button>
        )}
      </Sheet>
      <Dialog
        open={open === 'delete'}
        title={t('lists.deleteTitle', { name: list.name })}
        onClose={close}
        actions={
          <>
            <Button onClick={close}>{t('common.cancel')}</Button>
            <Button variant="danger" disabled={remove.isPending} onClick={() => remove.mutate()}>
              {t('common.delete')}
            </Button>
          </>
        }
      >
        {t(list.members.length > 1 ? 'lists.deleteTextShared' : 'lists.deleteText')}
        {remove.error && <ErrorMessage>{errorText(remove.error)}</ErrorMessage>}
      </Dialog>
    </>
  );
}
