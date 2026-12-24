import { useInfiniteQuery } from '@tanstack/react-query';
import { historyPageSchema } from '../../shared/history.ts';
import { api, errorText } from '../api/client.ts';
import { Button } from '../ui/Button.tsx';
import { ErrorMessage, Loading } from '../ui/Feedback.tsx';
import { Sheet } from '../ui/Sheet.tsx';
import { changeTexts, entryText } from './historyText.ts';

const timeFormat = new Intl.DateTimeFormat('de-DE', { dateStyle: 'medium', timeStyle: 'short' });

type HistorySheetProps = {
  /** Path of the list or task in the API. */
  path: `/lists/${string}` | `/tasks/${string}`;
  onClose: () => void;
};

export function HistorySheet({ path, onClose }: HistorySheetProps) {
  const { data, error, isPending, refetch, hasNextPage, fetchNextPage, isFetchingNextPage } =
    useInfiniteQuery({
      // Starts with "tasks", so that every change refreshes it.
      queryKey: ['tasks', 'history', path],
      queryFn: ({ pageParam }) =>
        api(`${path}/history${pageParam ? `?before=${pageParam}` : ''}`, historyPageSchema),
      initialPageParam: 0,
      getNextPageParam: (last) => (last.hasMore ? last.entries.at(-1)?.id : undefined),
    });
  const entries = data?.pages.flatMap((page) => page.entries) ?? [];

  return (
    <Sheet open reading title="Verlauf" onClose={onClose}>
      {isPending && <Loading />}
      {error && <ErrorMessage onRetry={() => void refetch()}>{errorText(error)}</ErrorMessage>}
      {data && entries.length === 0 && (
        <p className="py-4 text-center text-secondary">Noch keine Änderungen, seit ihr teilt.</p>
      )}
      {entries.length > 0 && (
        <ol className="divide-y divide-line rounded-card bg-surface">
          {entries.map((entry) => (
            <li key={entry.id} className="px-4 py-3">
              <p className="wrap-anywhere">{entryText(entry)}</p>
              {changeTexts(entry).map((text) => (
                <p key={text} className="text-sm wrap-anywhere whitespace-pre-wrap text-secondary">
                  {text}
                </p>
              ))}
              <time dateTime={entry.createdAt} className="text-sm text-secondary">
                {timeFormat.format(new Date(entry.createdAt))}
              </time>
            </li>
          ))}
        </ol>
      )}
      {hasNextPage && (
        <Button
          className="w-full"
          disabled={isFetchingNextPage}
          onClick={() => void fetchNextPage()}
        >
          Mehr anzeigen
        </Button>
      )}
    </Sheet>
  );
}
