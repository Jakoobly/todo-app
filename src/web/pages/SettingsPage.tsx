import { ChevronRight, CircleCheck } from 'lucide-react';
import { Link } from 'react-router';
import { AccountSettings } from '../auth/AccountSettings.tsx';
import { Page } from '../layout/Page.tsx';
import { InstallHelp } from '../pwa/InstallHelp.tsx';
import { ThemePicker } from '../theme/ThemePicker.tsx';

export function SettingsPage() {
  return (
    <Page title="Einstellungen">
      <Link
        to="/erledigt"
        className="mb-8 flex min-h-14 items-center gap-3 rounded-card bg-surface px-4 md:hidden"
      >
        <CircleCheck aria-hidden size={20} />
        <span className="flex-1">Erledigt</span>
        <ChevronRight aria-hidden size={18} className="text-secondary" />
      </Link>
      <div className="space-y-8">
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
