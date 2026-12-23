import { MapPinOff } from 'lucide-react';
import { Link } from 'react-router';
import { Page } from '../layout/Page.tsx';
import { EmptyState } from '../ui/Feedback.tsx';

export function NotFoundPage() {
  return (
    <Page title="Seite nicht gefunden">
      <EmptyState icon={MapPinOff} title="Hier ist nichts">
        Die Adresse stimmt nicht oder die Seite gibt es nicht mehr.
      </EmptyState>
      <p className="text-center">
        <Link to="/heute" className="inline-flex min-h-11 items-center underline">
          Zu „Heute“
        </Link>
      </p>
    </Page>
  );
}
