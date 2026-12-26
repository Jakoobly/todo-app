import { useQuery } from '@tanstack/react-query';
import {
  ArrowUpDown,
  Bookmark,
  CircleCheck,
  FolderPlus,
  List as ListIcon,
  Plus,
  Settings,
  Trash2,
  UserCheck,
} from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import { errorText } from '../api/client.ts';
import { t } from '../i18n/language.ts';
import { useIsPhone } from '../layout/dock.ts';
import { Page } from '../layout/Page.tsx';
import { TaskSearch } from '../tasks/TaskSearch.tsx';
import { Button } from '../ui/Button.tsx';
import { EmptyState, ErrorMessage, Loading } from '../ui/Feedback.tsx';
import { LinkRow } from '../ui/LinkRow.tsx';
import { ListGroup } from './ListGroup.tsx';
import { ListNameSheet } from './ListNameSheet.tsx';
import { ListRows } from './ListRows.tsx';
import { linesOf } from './moves.ts';
import { OrderSheet } from './OrderSheet.tsx';
import { createGroup, createList, groupsQuery, listsQuery, orderLists } from './queries.ts';

export function ListsPage() {
  const [open, setOpen] = useState<'new' | 'group' | 'order'>();
  const { data, error, isPending, refetch } = useQuery(listsQuery);
  const { data: groups = [] } = useQuery(groupsQuery);
  const isPhone = useIsPhone();
  const close = () => setOpen(undefined);
  // Also catches lists whose group is not loaded yet, so that none is ever missing.
  const single = data?.filter(({ groupId }) => !groups.some(({ id }) => id === groupId)) ?? [];

  const content = (
    <>
      <div className="rows rows-after-icon mb-6 rounded-card bg-surface shadow-card md:hidden">
        <LinkRow to="/zugewiesen" icon={UserCheck} label={t('nav.assigned')} />
        <LinkRow to="/markiert" icon={Bookmark} label={t('nav.flagged')} />
        <LinkRow to="/erledigt" icon={CircleCheck} label={t('nav.done')} />
      </div>
      {isPending && <Loading />}
      {error && <ErrorMessage onRetry={() => void refetch()}>{errorText(error)}</ErrorMessage>}
      {data?.length === 0 && (
        <EmptyState icon={ListIcon} title={t('lists.empty')}>
          {t('lists.emptyText')}
        </EmptyState>
      )}
      {data && (
        <div className="space-y-4">
          {single.length > 0 && <ListRows lists={single} />}
          {groups.map((group) => (
            <ListGroup
              key={group.id}
              group={group}
              lists={data.filter(({ groupId }) => groupId === group.id)}
            />
          ))}
        </div>
      )}
      <div className="mt-6 flex flex-wrap gap-2">
        {data && data.length > 0 && (
          <Button variant="plain" onClick={() => setOpen('group')}>
            <FolderPlus aria-hidden size={18} /> {t('lists.newGroup')}
          </Button>
        )}
        {data && data.length + groups.length > 1 && (
          <Button variant="plain" onClick={() => setOpen('order')}>
            <ArrowUpDown aria-hidden size={18} /> {t('lists.sort')}
          </Button>
        )}
        <Link
          to="/papierkorb"
          className="inline-flex min-h-11 items-center gap-2 rounded-control px-4 hover:bg-subtle"
        >
          <Trash2 aria-hidden size={18} /> {t('trash.title')}
        </Link>
      </div>
    </>
  );

  return (
    <Page
      title={t('nav.lists')}
      action={
        <div className="flex shrink-0 items-center">
          <Button variant="plain" onClick={() => setOpen('new')}>
            <Plus aria-hidden size={20} /> {t('lists.new')}
          </Button>
          <Link
            to="/einstellungen"
            aria-label={t('nav.settings')}
            className="-mr-2.5 inline-flex size-11 items-center justify-center rounded-control md:hidden"
          >
            <Settings aria-hidden size={22} strokeWidth={1.75} />
          </Link>
        </div>
      }
    >
      {/* Larger screens have the search and these views next to the page. */}
      {isPhone ? <TaskSearch>{content}</TaskSearch> : content}

      {open === 'new' && <ListNameSheet title={t('lists.new')} save={createList} onClose={close} />}
      {open === 'group' && (
        <ListNameSheet title={t('lists.newGroup')} save={createGroup} onClose={close} />
      )}
      {open === 'order' && data && (
        <OrderSheet
          lines={linesOf(
            data.map(({ id, name, groupId }) => ({ id, title: name, headingId: groupId })),
            groups,
          )}
          save={orderLists}
          onClose={close}
        />
      )}
    </Page>
  );
}
