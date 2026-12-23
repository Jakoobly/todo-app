import { Copy, Share } from 'lucide-react';
import { useState } from 'react';
import type { CreatedLink } from '../../shared/people.ts';
import { Button } from '../ui/Button.tsx';
import { TextField } from '../ui/TextField.tsx';

const dateFormat = new Intl.DateTimeFormat('de-DE', { dateStyle: 'medium', timeStyle: 'short' });

export function ShareLink({ link, purpose }: { link: CreatedLink; purpose: string }) {
  const [message, setMessage] = useState('');

  async function copy() {
    try {
      await navigator.clipboard.writeText(link.url);
      setMessage('Kopiert.');
    } catch {
      setMessage('Kopieren ging nicht. Markiere den Link und kopiere ihn von Hand.');
    }
  }

  return (
    <div className="space-y-3">
      <TextField
        label="Link"
        value={link.url}
        readOnly
        onFocus={(event) => event.currentTarget.select()}
        hint={`Einmal nutzbar, gültig bis ${dateFormat.format(new Date(link.expiresAt))}. Er wird nur jetzt angezeigt.`}
      />
      <div className="flex gap-3">
        <Button className="flex-1" onClick={copy}>
          <Copy aria-hidden size={18} />
          Kopieren
        </Button>
        {'share' in navigator && (
          <Button
            className="flex-1"
            // Closing the share menu counts as an error, but needs no message.
            onClick={() =>
              navigator.share({ title: purpose, url: link.url }).catch(() => undefined)
            }
          >
            <Share aria-hidden size={18} />
            Teilen
          </Button>
        )}
      </div>
      <output className="block text-sm text-secondary">{message}</output>
    </div>
  );
}
