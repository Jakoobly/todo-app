import { Check, Download, Share, SquarePlus } from 'lucide-react';
import { Emphasis } from '../i18n/Emphasis.tsx';
import { t } from '../i18n/language.ts';
import { Button } from '../ui/Button.tsx';
import { isAppleMobile, isInstalled, useInstallPrompt } from './install.ts';

const appleSteps = [
  { Icon: Share, text: 'pwa.appleShare' },
  { Icon: SquarePlus, text: 'pwa.appleHome' },
  { Icon: Check, text: 'pwa.appleAdd' },
] as const;

function AppleSteps() {
  return (
    <ol className="rows rounded-card bg-surface shadow-card">
      {appleSteps.map(({ Icon, text }, index) => (
        <li key={index} className="flex items-center gap-4 px-4 py-3">
          <span className="grid size-11 shrink-0 place-items-center rounded-control bg-subtle">
            <Icon aria-hidden size={24} />
          </span>
          <p>
            <Emphasis text={t(text)} />
          </p>
        </li>
      ))}
    </ol>
  );
}

export function InstallHelp() {
  const install = useInstallPrompt();
  if (isInstalled()) return null;

  return (
    <section>
      <h2 className="mb-2 text-sm text-secondary">{t('pwa.install')}</h2>
      {install && (
        <Button onClick={install}>
          <Download aria-hidden size={18} />
          {t('pwa.installHere')}
        </Button>
      )}
      {!install && isAppleMobile() && <AppleSteps />}
      {!install && !isAppleMobile() && <p>{t('pwa.installMenu')}</p>}
    </section>
  );
}
