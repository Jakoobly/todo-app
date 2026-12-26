import { useQuery } from '@tanstack/react-query';
import { Search, SearchX } from 'lucide-react';
import { useEffect, useState } from 'react';
import { errorText } from '../api/client.ts';
import { t } from '../i18n/language.ts';
import { Page } from '../layout/Page.tsx';
import { EmptyState, ErrorMessage } from '../ui/Feedback.tsx';
import { searchQuery } from './queries.ts';
import { TaskList } from './TaskList.tsx';

/** Waits until typing pauses, so that not every letter causes a request. */
function useSettled(value: string): string {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setSettled(value), 250);
    return () => clearTimeout(timer);
  }, [value]);
  return settled;
}

export function SearchPage() {
  const [text, setText] = useState('');
  const [archive, setArchive] = useState(false);
  const words = useSettled(text.trim());
  const { data, error, refetch } = useQuery(searchQuery(words, archive));
  const results = words ? data : undefined;

  return (
    <Page title={t('nav.search')}>
      <search className="mb-6 block">
        <div className="flex min-h-14 items-center gap-3 rounded-card bg-surface shadow-card px-4 field-ring">
          <Search aria-hidden size={20} className="shrink-0 text-secondary" />
          <input
            type="search"
            aria-label={t('views.searchField')}
            placeholder={t('views.searchPlaceholder')}
            value={text}
            onChange={(event) => setText(event.target.value)}
            maxLength={200}
            autoComplete="off"
            enterKeyHint="search"
            className="min-h-14 min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-secondary"
          />
        </div>
        <label className="mt-1 inline-flex min-h-11 cursor-pointer items-center gap-2.5 px-1">
          <input
            type="checkbox"
            checked={archive}
            onChange={(event) => setArchive(event.target.checked)}
            className="size-5 accent-primary outline-offset-2"
          />
          {t('views.searchDone')}
        </label>
      </search>
      {error && words && (
        <ErrorMessage onRetry={() => void refetch()}>{errorText(error)}</ErrorMessage>
      )}
      <output className="sr-only">
        {results &&
          (results.hasMore
            ? t('views.searchCountMore', { number: results.tasks.length })
            : t('views.searchCount', { count: results.tasks.length }))}
      </output>
      {results?.tasks.length === 0 && (
        <EmptyState icon={SearchX} title={t('views.searchEmpty')}>
          {t(archive ? 'views.searchEmptyText' : 'views.searchEmptyTextOpen')}
        </EmptyState>
      )}
      {results && results.tasks.length > 0 && (
        <TaskList tasks={results.tasks} showList contains={archive ? 'all' : 'open'} />
      )}
      {results?.hasMore && <p className="mt-3 text-sm text-secondary">{t('views.searchMore')}</p>}
    </Page>
  );
}
