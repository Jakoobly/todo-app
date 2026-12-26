import { RefreshCw, WifiOff } from 'lucide-react';
import { t } from '../i18n/language.ts';
import { Button } from '../ui/Button.tsx';
import { useOnline } from './online.ts';
import { useNewVersion } from './version.ts';

const box = 'mb-4 flex items-center gap-3 rounded-card bg-surface shadow-card px-4 py-2';

/** App-wide notices above every page. The output element announces them to screen readers. */
export function Notices() {
  const online = useOnline();
  const newVersion = useNewVersion();

  return (
    <output className="block">
      {!online && (
        <span className={`${box} min-h-14`}>
          <WifiOff aria-hidden size={20} className="shrink-0" />
          {t('pwa.offline')}
        </span>
      )}
      {online && newVersion && (
        <span className={box}>
          <RefreshCw aria-hidden size={20} className="shrink-0" />
          <span className="flex-1">{t('pwa.newVersion')}</span>
          <Button onClick={() => window.location.reload()}>{t('pwa.reload')}</Button>
        </span>
      )}
    </output>
  );
}
