import { useInfiniteQuery } from '@tanstack/react-query';
import { CircleCheck } from 'lucide-react';
import type { Task } from '../../shared/tasks.ts';
import { localDate } from '../../shared/urgency.ts';
import { errorText } from '../api/client.ts';
import { t } from '../i18n/language.ts';
import { Page } from '../layout/Page.tsx';
import { Button } from '../ui/Button.tsx';
import { EmptyState, ErrorMessage, Loading } from '../ui/Feedback.tsx';
import { dateText } from './dueText.ts';
import { archivePage } from './queries.ts';
import { TaskList } from './TaskList.tsx';

const dayOf = ({ completedAt }: Task) => (completedAt ? localDate(new Date(completedAt)) : '');

export function ArchivePage() {
  const { data, error, isPending, refetch, hasNextPage, fetchNextPage, isFetchingNextPage } =
    useInfiniteQuery({
      queryKey: ['tasks', 'archive'],
      queryFn: ({ pageParam }) => archivePage(pageParam),
      initialPageParam: 0,
      getNextPageParam: (last, _pages, offset) =>
        last.hasMore ? offset + last.tasks.length : undefined,
    });
  const tasks = data?.pages.flatMap((page) => page.tasks) ?? [];

  return (
    <Page title={t('nav.done')}>
      {isPending && <Loading />}
      {error && <ErrorMessage onRetry={() => void refetch()}>{errorText(error)}</ErrorMessage>}
      {data && tasks.length === 0 && (
        <EmptyState icon={CircleCheck} title={t('views.doneEmpty')}>
          {t('views.doneEmptyText')}
        </EmptyState>
      )}
      <div className="space-y-6">
        {Object.entries(Object.groupBy(tasks, dayOf)).map(([day, group = []]) => (
          <section key={day} data-folds>
            <h2 className="mb-2 px-1 text-[0.9375rem] font-semibold">{dateText(day)}</h2>
            <TaskList tasks={group} showList contains="done" />
          </section>
        ))}
        {hasNextPage && (
          <Button
            className="w-full"
            disabled={isFetchingNextPage}
            onClick={() => void fetchNextPage()}
          >
            {t('common.showMore')}
          </Button>
        )}
      </div>
    </Page>
  );
}
