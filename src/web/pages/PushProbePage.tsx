import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router';
import { type PushProbe, pushProbeConfigSchema } from '../../shared/push.ts';
import { Page } from '../layout/Page.tsx';
import { isPushSupported, subscribeToPush } from '../push/subscribe.ts';
import { Button } from '../ui/Button.tsx';
import { ErrorMessage, Loading } from '../ui/Feedback.tsx';

const endpoint = '/api/probe/push';

async function loadPublicKey(): Promise<string | null> {
  const response = await fetch(endpoint);
  if (!response.ok) return null;
  return pushProbeConfigSchema.parse(await response.json()).publicKey;
}

/** Internal page for ticket S1-06, reachable only by its address while the probe is on. */
export function PushProbePage() {
  const [params] = useSearchParams();
  const [publicKey, setPublicKey] = useState<string | null>();
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    loadPublicKey().then(setPublicKey, () => setPublicKey(null));
  }, []);

  async function send(delaySeconds: PushProbe['delaySeconds']) {
    if (!publicKey) return;
    setBusy(true);
    setError('');
    setMessage('');
    try {
      const subscription = await subscribeToPush(publicKey);
      if (!subscription) {
        setError('Push ist nicht erlaubt. Ändere das in den Einstellungen deines Geräts.');
        return;
      }
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ subscription, delaySeconds }),
      });
      if (!response.ok) throw new Error(`Status ${response.status}`);
      setMessage(
        delaySeconds === 0
          ? 'Gesendet. Die Nachricht sollte gleich erscheinen.'
          : 'Schließe jetzt die App und sperre das Gerät. Die Nachricht kommt in einer Minute.',
      );
    } catch (cause) {
      setError(`Senden hat nicht geklappt (${cause instanceof Error ? cause.message : 'Fehler'}).`);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Page title="Push testen">
      {params.has('geoeffnet') && (
        <p className="mb-4">
          Die App wurde über die Nachricht geöffnet
          {params.has('aktion') && ` (Knopf „${params.get('aktion')}“)`}.
        </p>
      )}
      {publicKey === undefined && <Loading />}
      {publicKey === null && (
        <ErrorMessage>Der Push-Test ist auf dem Server ausgeschaltet.</ErrorMessage>
      )}
      {publicKey && !isPushSupported() && (
        <ErrorMessage>
          Dieser Browser kann hier kein Push. Auf dem iPhone muss die App zuerst zum Home-Bildschirm
          hinzugefügt sein.
        </ErrorMessage>
      )}
      {publicKey && isPushSupported() && (
        <div className="flex flex-col gap-3">
          <Button variant="primary" disabled={busy} onClick={() => send(60)}>
            In einer Minute senden
          </Button>
          <Button disabled={busy} onClick={() => send(0)}>
            Sofort senden
          </Button>
          <output>{message}</output>
          {error && <ErrorMessage>{error}</ErrorMessage>}
        </div>
      )}
    </Page>
  );
}
