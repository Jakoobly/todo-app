import { t } from '../i18n/language.ts';
import { ErrorMessage } from '../ui/Feedback.tsx';

/** Also covers a page part that no longer exists because a new version was installed meanwhile. */
export function CrashPage() {
  return (
    <main className="mx-auto max-w-2xl px-4 py-10">
      <title>{`${t('errors.crashTab')} · To-dos`}</title>
      <h1 className="mb-6 text-3xl font-bold tracking-tight">{t('errors.crashTitle')}</h1>
      <ErrorMessage onRetry={() => window.location.reload()}>{t('errors.crashText')}</ErrorMessage>
    </main>
  );
}
