import { ChevronRight, CircleCheck, Users } from 'lucide-react';
import { Link } from 'react-router';
import { AccountSettings } from '../auth/AccountSettings.tsx';
import { useMe } from '../auth/me.ts';
import { BackupStatusRow } from '../backup/BackupStatusRow.tsx';
import { Page } from '../layout/Page.tsx';
import { InstallHelp } from '../pwa/InstallHelp.tsx';
import { ThemePicker } from '../theme/ThemePicker.tsx';

export function SettingsPage() {
  const me = useMe();
  return (
    <Page title="Einstellungen">
      <Link
        to="/erledigt"
        className="mb-8 flex min-h-14 items-center gap-3 rounded-card bg-surface shadow-card px-4 md:hidden"
      >
        <CircleCheck aria-hidden size={20} />
        <span className="flex-1">Erledigt</span>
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
              <span className="flex-1">Personen und Einladungen</span>
              <ChevronRight aria-hidden size={18} className="text-secondary" />
            </Link>
            <BackupStatusRow />
          </section>
        )}
        <AccountSettings />
        <ThemePicker />
        <InstallHelp />
        <section>
          <h2 className="mb-2 text-sm text-secondary">Über diese App</h2>
          <p>Freie Software unter der MIT-Lizenz.</p>
          <p className="flex gap-6">
            <a
              href="https://github.com/Jakoobly/todo-app"
              className="inline-flex min-h-11 items-center underline"
            >
              Quellcode
            </a>
            <a href="/licenses.txt" className="inline-flex min-h-11 items-center underline">
              Verwendete Pakete
            </a>
          </p>
        </section>
      </div>
    </Page>
  );
}
