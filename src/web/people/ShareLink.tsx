import { Copy, Share } from 'lucide-react';
import { useState } from 'react';
import { t } from '../i18n/language.ts';
import { Button } from '../ui/Button.tsx';
import { TextField } from '../ui/TextField.tsx';

type ShareLinkProps = { url: string; purpose: string; hint: string };

export function ShareLink({ url, purpose, hint }: ShareLinkProps) {
  const [message, setMessage] = useState('');

  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setMessage(t('links.copied'));
    } catch {
      setMessage(t('links.copyFailed'));
    }
  }

  return (
    <div className="space-y-3">
      <TextField
        label={t('links.link')}
        value={url}
        readOnly
        onFocus={(event) => event.currentTarget.select()}
        hint={hint}
      />
      <div className="flex gap-3">
        <Button className="flex-1" onClick={copy}>
          <Copy aria-hidden size={18} />
          {t('links.copy')}
        </Button>
        {'share' in navigator && (
          <Button
            className="flex-1"
            // Closing the share menu counts as an error, but needs no message.
            onClick={() => navigator.share({ title: purpose, url }).catch(() => undefined)}
          >
            <Share aria-hidden size={18} />
            {t('common.share')}
          </Button>
        )}
      </div>
      <output className="block text-sm text-secondary">{message}</output>
    </div>
  );
}
