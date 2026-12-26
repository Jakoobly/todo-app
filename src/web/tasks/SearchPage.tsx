import { t } from '../i18n/language.ts';
import { Page } from '../layout/Page.tsx';
import { TaskSearch } from './TaskSearch.tsx';

export const SearchPage = () => (
  <Page title={t('nav.search')}>
    <TaskSearch />
  </Page>
);
