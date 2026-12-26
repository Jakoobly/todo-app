import { useMutation, useQuery } from '@tanstack/react-query';
import { Trash2 } from 'lucide-react';
import { dayOfMonth } from '../i18n/dates.ts';
import { errorText } from '../api/client.ts';
import { t } from '../i18n/language.ts';
import { Page } from '../layout/Page.tsx';
import { restoreList } from '../lists/queries.ts';
import { Button } from '../ui/Button.tsx';
import { EmptyState, ErrorMessage, Loading } from '../ui/Feedback.tsx';
import { showToast } from '../ui/Toast.tsx';
import { restoreTask, trashQuery } from './queries.ts';

const day = 24 * 60 * 60_000;
export function TrashPage() {
  const { data, error, isPending, refetch } = useQuery(trashQuery);
  const entries =
    data &&
    [
      ...data.lists.map((list) => ({ ...list, kind: t('task.list'), restore: restoreList })),
      ...data.tasks.map((task) => ({
        id: task.id,
        name: task.title,
        deletedAt: task.deletedAt,
        kind: t('task.task'),
        restore: restoreTask,
      })),
    ].toSorted((a, b) => b.deletedAt.localeCompare(a.deletedAt));

  return (
    <Page title={t('trash.title')}>
      {isPending && <Loading />}
      {error && <ErrorMessage onRetry={() => void refetch()}>{errorText(error)}</ErrorMessage>}
      {entries?.length === 0 && (
        <EmptyState icon={Trash2} title={t('trash.empty')}>
          {t('trash.emptyText')}
        </EmptyState>
      )}
      {entries && entries.length > 0 && (
        <ul className="rows rounded-card bg-surface shadow-card">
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
    onSuccess: () => showToast({ text: t('trash.restored') }),
    onError: (error) => showToast({ text: errorText(error) }),
  });
  const goneOn = new Date(new Date(deletedAt).getTime() + 30 * day);

  return (
    <li className="flex min-h-14 items-center gap-3 py-2 pr-2 pl-4">
      <div className="min-w-0 flex-1">
        <p className="wrap-anywhere">{name}</p>
        <p className="text-sm text-secondary">
          {t('trash.until', { kind, date: dayOfMonth(goneOn) })}
        </p>
      </div>
      <Button
        variant="plain"
        aria-label={t('trash.restoreNamed', { name })}
        disabled={isPending}
        onClick={() => mutate()}
      >
        {t('trash.restore')}
      </Button>
    </li>
  );
}
