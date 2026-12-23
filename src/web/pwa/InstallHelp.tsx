import { Check, Download, type LucideIcon, Share, SquarePlus } from 'lucide-react';
import type { ReactNode } from 'react';
import { Button } from '../ui/Button.tsx';
import { isAppleMobile, isInstalled, useInstallPrompt } from './install.ts';

const appleSteps: { Icon: LucideIcon; text: ReactNode }[] = [
  {
    Icon: Share,
    text: (
      <>
        Tippe in Safari auf <strong>Teilen</strong>. Siehst du das Symbol nicht, tippe zuerst auf
        die drei Punkte.
      </>
    ),
  },
  {
    Icon: SquarePlus,
    text: (
      <>
        Wähle weiter unten <strong>Zum Home-Bildschirm</strong>.
      </>
    ),
  },
  {
    Icon: Check,
    text: (
      <>
        Tippe auf <strong>Hinzufügen</strong> und öffne die App ab jetzt über ihr Symbol.
      </>
    ),
  },
];

function AppleSteps() {
  return (
    <ol className="divide-y divide-line rounded-card bg-surface">
      {appleSteps.map(({ Icon, text }, index) => (
        <li key={index} className="flex items-center gap-4 px-4 py-3">
          <span className="grid size-11 shrink-0 place-items-center rounded-control bg-subtle">
            <Icon aria-hidden size={24} />
          </span>
          <p>{text}</p>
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
      <h2 className="mb-2 text-sm text-secondary">App installieren</h2>
      {install && (
        <Button onClick={install}>
          <Download aria-hidden size={18} />
          Auf diesem Gerät installieren
        </Button>
      )}
      {!install && isAppleMobile() && <AppleSteps />}
      {!install && !isAppleMobile() && (
        <p>
          Öffne das Menü deines Browsers und wähle „App installieren“ oder „Zum Startbildschirm
          hinzufügen“.
        </p>
      )}
    </section>
  );
}
