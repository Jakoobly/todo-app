import { useQuery } from '@tanstack/react-query';
import { UserCheck } from 'lucide-react';
import { errorText } from '../api/client.ts';
import { t } from '../i18n/language.ts';
import { Page } from '../layout/Page.tsx';
import { EmptyState, ErrorMessage, Loading } from '../ui/Feedback.tsx';
import { assignedQuery } from './queries.ts';
import { TaskList } from './TaskList.tsx';

export function AssignedPage() {
  const { data: tasks, error, isPending, refetch } = useQuery(assignedQuery);
  return (
    <Page title={t('nav.assigned')}>
      {isPending && <Loading />}
      {error && <ErrorMessage onRetry={() => void refetch()}>{errorText(error)}</ErrorMessage>}
      {tasks?.length === 0 && (
        <EmptyState icon={UserCheck} title={t('views.assignedEmpty')}>
          {t('views.assignedEmptyText')}
        </EmptyState>
      )}
      {tasks && tasks.length > 0 && <TaskList tasks={tasks} showList />}
    </Page>
  );
}
