import { useQuery } from '@tanstack/react-query';
import { UserCheck } from 'lucide-react';
import { errorText } from '../api/client.ts';
import { Page } from '../layout/Page.tsx';
import { EmptyState, ErrorMessage, Loading } from '../ui/Feedback.tsx';
import { assignedQuery } from './queries.ts';
import { TaskList } from './TaskList.tsx';

export function AssignedPage() {
  const { data: tasks, error, isPending, refetch } = useQuery(assignedQuery);
  return (
    <Page title="Mir zugewiesen">
      {isPending && <Loading />}
      {error && <ErrorMessage onRetry={() => void refetch()}>{errorText(error)}</ErrorMessage>}
      {tasks?.length === 0 && (
        <EmptyState icon={UserCheck} title="Dir ist nichts zugewiesen">
          Hier stehen Aufgaben aus geteilten Listen, für die du zuständig bist.
        </EmptyState>
      )}
      {tasks && tasks.length > 0 && <TaskList tasks={tasks} showList />}
    </Page>
  );
}
