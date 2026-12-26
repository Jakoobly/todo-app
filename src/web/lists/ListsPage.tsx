import { useQuery } from '@tanstack/react-query';
import {
  ArrowUpDown,
  Bookmark,
  FolderPlus,
  List as ListIcon,
  Plus,
  Trash2,
  UserCheck,
} from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import { errorText } from '../api/client.ts';
import { Page } from '../layout/Page.tsx';
import { Button } from '../ui/Button.tsx';
import { EmptyState, ErrorMessage, Loading } from '../ui/Feedback.tsx';
import { LinkRow } from '../ui/LinkRow.tsx';
import { ListGroup } from './ListGroup.tsx';
import { ListNameSheet } from './ListNameSheet.tsx';
import { ListRows } from './ListRows.tsx';
import { OrderSheet } from './OrderSheet.tsx';
import { createGroup, createList, groupsQuery, listsQuery, orderLists } from './queries.ts';

export function ListsPage() {
  const [open, setOpen] = useState<'new' | 'group' | 'order'>();
  const { data, error, isPending, refetch } = useQuery(listsQuery);
  const { data: groups = [] } = useQuery(groupsQuery);
  const close = () => setOpen(undefined);
  // Also catches lists whose group is not loaded yet, so that none is ever missing.
  const single = data?.filter(({ groupId }) => !groups.some(({ id }) => id === groupId)) ?? [];

  return (
    <Page
      title="Listen"
      action={
        <Button variant="plain" onClick={() => setOpen('new')}>
          <Plus aria-hidden size={20} /> Neue Liste
        </Button>
      }
    >
      <div className="rows rows-after-icon mb-6 rounded-card bg-surface shadow-card md:hidden">
        <LinkRow to="/zugewiesen" icon={UserCheck} label="Mir zugewiesen" />
        <LinkRow to="/markiert" icon={Bookmark} label="Markiert" />
      </div>
      {isPending && <Loading />}
      {error && <ErrorMessage onRetry={() => void refetch()}>{errorText(error)}</ErrorMessage>}
      {data?.length === 0 && (
        <EmptyState icon={ListIcon} title="Noch keine Liste">
          Lege eine an, um Aufgaben zu sammeln.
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
            <FolderPlus aria-hidden size={18} /> Neue Gruppe
          </Button>
        )}
        {data && data.length + groups.length > 1 && (
          <Button variant="plain" onClick={() => setOpen('order')}>
            <ArrowUpDown aria-hidden size={18} /> Sortieren
          </Button>
        )}
        <Link
          to="/papierkorb"
          className="inline-flex min-h-11 items-center gap-2 rounded-control px-4 hover:bg-subtle"
        >
          <Trash2 aria-hidden size={18} /> Papierkorb
        </Link>
      </div>

      {open === 'new' && <ListNameSheet title="Neue Liste" save={createList} onClose={close} />}
      {open === 'group' && <ListNameSheet title="Neue Gruppe" save={createGroup} onClose={close} />}
      {open === 'order' && data && (
        <OrderSheet
          items={data.map(({ id, name, groupId }) => ({ id, title: name, headingId: groupId }))}
          headings={groups}
          save={orderLists}
          onClose={close}
        />
      )}
    </Page>
  );
}
