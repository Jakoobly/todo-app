import { useQuery } from '@tanstack/react-query';
import {
  ArrowUpDown,
  ChevronRight,
  List as ListIcon,
  Plus,
  Trash2,
  UserCheck,
  Users,
} from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import { errorText } from '../api/client.ts';
import { Page } from '../layout/Page.tsx';
import { Button } from '../ui/Button.tsx';
import { EmptyState, ErrorMessage, Loading } from '../ui/Feedback.tsx';
import { LinkRow } from '../ui/LinkRow.tsx';
import { ListNameSheet } from './ListNameSheet.tsx';
import { OrderSheet } from './OrderSheet.tsx';
import { sharedText } from './sharing.ts';
import { createList, listsQuery, orderLists } from './queries.ts';

export function ListsPage() {
  const [open, setOpen] = useState<'new' | 'order'>();
  const { data, error, isPending, refetch } = useQuery(listsQuery);
  const close = () => setOpen(undefined);

  return (
    <Page
      title="Listen"
      action={
        <Button variant="plain" onClick={() => setOpen('new')}>
          <Plus aria-hidden size={20} /> Neue Liste
        </Button>
      }
    >
      <div className="mb-6 divide-y divide-line rounded-card bg-surface md:hidden">
        <LinkRow to="/zugewiesen" icon={UserCheck} label="Mir zugewiesen" />
      </div>
      {isPending && <Loading />}
      {error && <ErrorMessage onRetry={() => void refetch()}>{errorText(error)}</ErrorMessage>}
      {data?.length === 0 && (
        <EmptyState icon={ListIcon} title="Noch keine Liste">
          Lege eine an, um Aufgaben zu sammeln.
        </EmptyState>
      )}
      {data && data.length > 0 && (
        <ul className="divide-y divide-line overflow-hidden rounded-card bg-surface">
          {data.map((list) => (
            <li key={list.id}>
              <Link
                to={`/listen/${list.id}`}
                className="flex min-h-14 items-center gap-3 px-4 py-2"
              >
                <span className="min-w-0 flex-1">
                  <span className="block wrap-anywhere">{list.name}</span>
                  {list.members.length > 1 && (
                    <span className="flex items-center gap-1.5 text-sm text-secondary">
                      <Users aria-hidden size={14} className="shrink-0" />
                      <span className="truncate">{sharedText(list)}</span>
                    </span>
                  )}
                </span>
                <ChevronRight aria-hidden size={18} className="text-secondary" />
              </Link>
            </li>
          ))}
        </ul>
      )}
      <div className="mt-6 flex flex-wrap justify-between gap-2">
        <Link
          to="/papierkorb"
          className="inline-flex min-h-11 items-center gap-2 rounded-control px-4 hover:bg-subtle"
        >
          <Trash2 aria-hidden size={18} /> Papierkorb
        </Link>
        {data && data.length > 1 && (
          <Button variant="plain" onClick={() => setOpen('order')}>
            <ArrowUpDown aria-hidden size={18} /> Sortieren
          </Button>
        )}
      </div>

      {open === 'new' && <ListNameSheet title="Neue Liste" save={createList} onClose={close} />}
      {open === 'order' && data && (
        <OrderSheet
          items={data.map(({ id, name }) => ({ id, title: name }))}
          save={orderLists}
          onClose={close}
        />
      )}
    </Page>
  );
}
