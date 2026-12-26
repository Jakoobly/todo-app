import { ChevronRight, CircleCheck, Users } from 'lucide-react';
import { Link } from 'react-router';
import { AccountSettings } from '../auth/AccountSettings.tsx';
import { useMe } from '../auth/me.ts';
import { BackupStatusRow } from '../backup/BackupStatusRow.tsx';
import { t, useLanguage } from '../i18n/language.ts';
import { LanguagePicker } from '../i18n/LanguagePicker.tsx';
import { Page } from '../layout/Page.tsx';
import { InstallHelp } from '../pwa/InstallHelp.tsx';
import { ThemePicker } from '../theme/ThemePicker.tsx';

export function SettingsPage() {
  // The language is chosen here, so this page has to follow at once.
  useLanguage();
  const me = useMe();
  return (
    <Page title={t('nav.settings')}>
      <Link
        to="/erledigt"
        className="mb-8 flex min-h-14 items-center gap-3 rounded-card bg-surface shadow-card px-4 md:hidden"
      >
        <CircleCheck aria-hidden size={20} />
        <span className="flex-1">{t('nav.done')}</span>
        <ChevronRight aria-hidden size={18} className="text-secondary" />
      </Link>
      <div className="space-y-8">
        {me.role === 'admin' && (
          <section className="space-y-3">
            <Link
              to="/personen"
              className="flex min-h-14 items-center gap-3 rounded-card bg-surface shadow-card px-4"
            >
              <Users aria-hidden size={20} />
              <span className="flex-1">{t('settings.people')}</span>
              <ChevronRight aria-hidden size={18} className="text-secondary" />
            </Link>
            <BackupStatusRow />
          </section>
        )}
        <AccountSettings />
        <LanguagePicker />
        <ThemePicker />
        <InstallHelp />
        <section>
          <h2 className="mb-2 text-sm text-secondary">{t('settings.about')}</h2>
          <p>{t('settings.license')}</p>
          <p className="flex gap-6">
            <a
              href="https://github.com/Jakoobly/todo-app"
              className="inline-flex min-h-11 items-center underline"
            >
              {t('settings.source')}
            </a>
            <a href="/licenses.txt" className="inline-flex min-h-11 items-center underline">
              {t('settings.packages')}
            </a>
          </p>
        </section>
      </div>
    </Page>
  );
}
