import { Hammer } from 'lucide-react';
import { Page } from '../layout/Page.tsx';
import { EmptyState } from '../ui/Feedback.tsx';

/** Stands in for views that later tickets build. */
export function PlaceholderPage({ title }: { title: string }) {
  return (
    <Page title={title}>
      <EmptyState icon={Hammer} title="Noch im Bau">
        Diese Ansicht kommt in einem der nächsten Schritte.
      </EmptyState>
    </Page>
  );
}
