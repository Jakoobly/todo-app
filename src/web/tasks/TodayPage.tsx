import { useQuery } from '@tanstack/react-query';
import { Sun } from 'lucide-react';
import type { Task } from '../../shared/tasks.ts';
import { localDate, urgencyOf } from '../../shared/urgency.ts';
import { errorText } from '../api/client.ts';
import { t } from '../i18n/language.ts';
import { Page } from '../layout/Page.tsx';
import { listsQuery } from '../lists/queries.ts';
import { dayAndMonth } from '../ui/calendar.ts';
import { EmptyState, ErrorMessage, Loading } from '../ui/Feedback.tsx';
import { Ring } from '../ui/Ring.tsx';
import { deviceTimeZone } from './dueText.ts';
import { doneTodayQuery, todayQuery } from './queries.ts';
import { QuickAdd } from './QuickAdd.tsx';
import { TaskSections } from './TaskSections.tsx';
import { useNow } from './useNow.ts';

export function TodayPage() {
  const now = useNow();
  const { data: tasks, error, isPending, refetch } = useQuery(todayQuery);
  const { data: finished } = useQuery(doneTodayQuery);
  const { data: lists } = useQuery(listsQuery);
  const firstList = lists?.find(({ role }) => role === 'owner');
  const isOverdue = (task: Task) => urgencyOf(task, now) === 'overdue';

  return (
    <Page
      title={t('nav.today')}
      overline={dayAndMonth(localDate(now))}
      action={
        // Without open tasks the page says so in words, a full ring would only repeat it.
        tasks &&
        tasks.length > 0 &&
        finished && (
          <Ring
            done={finished.count}
            total={finished.count + tasks.length}
            label={t('views.todayProgress', {
              done: finished.count,
              total: finished.count + tasks.length,
            })}
          />
        )
      }
    >
      {isPending && <Loading />}
      {error && <ErrorMessage onRetry={() => void refetch()}>{errorText(error)}</ErrorMessage>}
      {tasks?.length === 0 && (
        <EmptyState icon={Sun} title={t('views.todayEmpty')}>
          {finished && finished.count > 0
            ? t('views.todayFinished', { count: finished.count })
            : t('views.todayEmptyText')}
        </EmptyState>
      )}
      {tasks && (
        <div className="space-y-6">
          <TaskSections
            sections={[
              { title: t('urgency.overdue'), tasks: tasks.filter(isOverdue) },
              { title: t('nav.today'), tasks: tasks.filter((task) => !isOverdue(task)) },
            ]}
          />
          {firstList && (
            <QuickAdd
              listId={firstList.id}
              due={{ date: localDate(now), time: null, timeZone: deviceTimeZone(), end: null }}
              label={t('task.newToday')}
              docked
            />
          )}
        </div>
      )}
    </Page>
  );
}
