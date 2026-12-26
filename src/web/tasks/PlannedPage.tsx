import { useQuery } from '@tanstack/react-query';
import { CalendarDays } from 'lucide-react';
import type { Task } from '../../shared/tasks.ts';
import { localDate, urgencyOf } from '../../shared/urgency.ts';
import { errorText } from '../api/client.ts';
import { t } from '../i18n/language.ts';
import { Page } from '../layout/Page.tsx';
import { EmptyState, ErrorMessage, Loading } from '../ui/Feedback.tsx';
import { dateText } from './dueText.ts';
import { plannedQuery } from './queries.ts';
import { TaskSections } from './TaskSections.tsx';
import { useNow } from './useNow.ts';

function sectionOf(task: Task, now: Date): string {
  if (urgencyOf(task, now) === 'overdue') return t('urgency.overdue');
  const day = task.due?.time && task.dueAt ? localDate(new Date(task.dueAt)) : task.due?.date;
  // A period that began earlier and still runs belongs to today.
  const today = localDate(now);
  return dateText(day && day > today ? day : today, now);
}

export function PlannedPage() {
  const now = useNow();
  const overdue = t('urgency.overdue');
  const { data: tasks, error, isPending, refetch } = useQuery(plannedQuery);
  const groups = Object.groupBy(tasks ?? [], (task) => sectionOf(task, now));

  return (
    <Page title={t('nav.planned')}>
      {isPending && <Loading />}
      {error && <ErrorMessage onRetry={() => void refetch()}>{errorText(error)}</ErrorMessage>}
      {tasks?.length === 0 && (
        <EmptyState icon={CalendarDays} title={t('views.plannedEmpty')}>
          {t('views.plannedEmptyText')}
        </EmptyState>
      )}
      <div className="space-y-6">
        <TaskSections
          sections={Object.entries(groups)
            .map(([title, group = []]) => ({ title, tasks: group }))
            // Tasks from earlier today can be overdue although others of the day are not.
            .toSorted((a, b) => Number(b.title === overdue) - Number(a.title === overdue))}
        />
      </div>
    </Page>
  );
}
