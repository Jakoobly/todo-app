import { MapPinOff } from 'lucide-react';
import { Link } from 'react-router';
import { t } from '../i18n/language.ts';
import { Page } from '../layout/Page.tsx';
import { EmptyState } from '../ui/Feedback.tsx';

export function NotFoundPage() {
  return (
    <Page title={t('errors.notFoundTitle')}>
      <EmptyState icon={MapPinOff} title={t('errors.notFoundEmpty')}>
        {t('errors.notFoundText')}
      </EmptyState>
      <p className="text-center">
        <Link to="/heute" className="inline-flex min-h-11 items-center underline">
          {t('errors.toToday')}
        </Link>
      </p>
    </Page>
  );
}
