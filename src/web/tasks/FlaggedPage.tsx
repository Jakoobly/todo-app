import { useQuery } from '@tanstack/react-query';
import { Bookmark } from 'lucide-react';
import { errorText } from '../api/client.ts';
import { Page } from '../layout/Page.tsx';
import { EmptyState, ErrorMessage, Loading } from '../ui/Feedback.tsx';
import { flaggedQuery } from './queries.ts';
import { TaskList } from './TaskList.tsx';

export function FlaggedPage() {
  const { data: tasks, error, isPending, refetch } = useQuery(flaggedQuery);
  return (
    <Page title="Markiert">
      {isPending && <Loading />}
      {error && <ErrorMessage onRetry={() => void refetch()}>{errorText(error)}</ErrorMessage>}
      {tasks?.length === 0 && (
        <EmptyState icon={Bookmark} title="Nichts markiert">
          Markiere Aufgaben in ihren Details, um sie hier wiederzufinden.
        </EmptyState>
      )}
      {tasks && tasks.length > 0 && <TaskList tasks={tasks} showList />}
    </Page>
  );
}
