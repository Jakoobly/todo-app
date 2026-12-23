import { useMutation, useQuery } from '@tanstack/react-query';
import { Trash2 } from 'lucide-react';
import { errorText } from '../api/client.ts';
import { Page } from '../layout/Page.tsx';
import { restoreList } from '../lists/queries.ts';
import { Button } from '../ui/Button.tsx';
import { EmptyState, ErrorMessage, Loading } from '../ui/Feedback.tsx';
import { showToast } from '../ui/Toast.tsx';
import { restoreTask, trashQuery } from './queries.ts';

const day = 24 * 60 * 60_000;
const dateFormat = new Intl.DateTimeFormat('de-DE', { day: 'numeric', month: 'long' });

export function TrashPage() {
  const { data, error, isPending, refetch } = useQuery(trashQuery);
  const entries =
    data &&
    [
      ...data.lists.map((list) => ({ ...list, kind: 'Liste', restore: restoreList })),
      ...data.tasks.map((task) => ({
        id: task.id,
        name: task.title,
        deletedAt: task.deletedAt,
        kind: 'Aufgabe',
        restore: restoreTask,
      })),
    ].toSorted((a, b) => b.deletedAt.localeCompare(a.deletedAt));

  return (
    <Page title="Papierkorb">
      {isPending && <Loading />}
      {error && <ErrorMessage onRetry={() => void refetch()}>{errorText(error)}</ErrorMessage>}
      {entries?.length === 0 && (
        <EmptyState icon={Trash2} title="Der Papierkorb ist leer">
          Gelöschtes bleibt hier 30 Tage und lässt sich wiederherstellen.
        </EmptyState>
      )}
      {entries && entries.length > 0 && (
        <ul className="divide-y divide-line rounded-card bg-surface">
          {entries.map((entry) => (
            <TrashRow key={entry.id} {...entry} />
          ))}
        </ul>
      )}
    </Page>
  );
}

type TrashRowProps = {
  id: string;
  name: string;
  kind: string;
  deletedAt: string;
  restore: (id: string) => Promise<unknown>;
};

function TrashRow({ id, name, kind, deletedAt, restore }: TrashRowProps) {
  const { mutate, isPending } = useMutation({
    mutationFn: () => restore(id),
    onSuccess: () => showToast({ text: 'Wiederhergestellt' }),
    onError: (error) => showToast({ text: errorText(error) }),
  });
  const goneOn = new Date(new Date(deletedAt).getTime() + 30 * day);

  return (
    <li className="flex min-h-14 items-center gap-3 py-2 pr-2 pl-4">
      <div className="min-w-0 flex-1">
        <p className="wrap-anywhere">{name}</p>
        <p className="text-sm text-secondary">
          {kind} · bis {dateFormat.format(goneOn)}
        </p>
      </div>
      <Button
        variant="plain"
        aria-label={`Zurückholen: ${name}`}
        disabled={isPending}
        onClick={() => mutate()}
      >
        Zurückholen
      </Button>
    </li>
  );
}
