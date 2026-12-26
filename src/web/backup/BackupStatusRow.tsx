import { useMutation, useQuery } from '@tanstack/react-query';
import { ChevronRight, DatabaseBackup } from 'lucide-react';
import { useState } from 'react';
import { type BackupStatus, backupStatusSchema } from '../../shared/backup.ts';
import { api, errorText } from '../api/client.ts';
import { queryClient } from '../auth/queries.ts';
import { Button } from '../ui/Button.tsx';
import { ErrorMessage } from '../ui/Feedback.tsx';
import { Sheet } from '../ui/Sheet.tsx';

const queryKey = ['backup'];
const dateFormat = new Intl.DateTimeFormat('de-DE', { dateStyle: 'medium', timeStyle: 'short' });

const summaries = { off: 'Nicht eingerichtet', failed: 'Fehlgeschlagen', ok: 'Aktiv' };

/** Only for the administrator. Problems stand out here, everything else opens on tap. */
export function BackupStatusRow() {
  const [open, setOpen] = useState(false);
  const { data, error } = useQuery({
    queryKey,
    queryFn: () => api('/admin/backup', backupStatusSchema),
  });
  const alarming = data && data.state !== 'ok';

  return (
    <>
      <button
        type="button"
        aria-haspopup="dialog"
        disabled={!data}
        onClick={() => setOpen(true)}
        className="flex min-h-14 w-full cursor-pointer items-center gap-3 rounded-card bg-surface shadow-card px-4 text-left"
      >
        <DatabaseBackup aria-hidden size={20} />
        <span className="flex-1">Sicherung</span>
        <span className={alarming ? 'text-danger' : 'text-secondary'}>
          {data ? summaries[data.state] : error ? 'Unbekannt' : ''}
        </span>
        <ChevronRight aria-hidden size={18} className="text-secondary" />
      </button>
      {open && data && <BackupSheet status={data} onClose={() => setOpen(false)} />}
    </>
  );
}

function BackupSheet({ status, onClose }: { status: BackupStatus; onClose: () => void }) {
  const { mutate, error, isPending } = useMutation({
    mutationFn: () => api('/admin/backup', backupStatusSchema, { method: 'POST' }),
    onSuccess: (result) => queryClient.setQueryData(queryKey, result),
  });
  const { state, lastBackupAt } = status;

  return (
    <Sheet open title="Sicherung" onClose={onClose}>
      {state === 'off' ? (
        <p>
          Es gibt noch keine Sicherung. Geht das Gerät kaputt, sind alle Aufgaben weg. Die Schritte
          zum Einrichten stehen in der Anleitung unter „Sicherung“.
        </p>
      ) : (
        <>
          {state === 'failed' && (
            <ErrorMessage>
              Die letzte Sicherung ist fehlgeschlagen. Prüfe, ob der Zielordner erreichbar und noch
              Platz frei ist. Der Grund steht im Protokoll des Servers.
            </ErrorMessage>
          )}
          <p className="text-secondary">
            {lastBackupAt
              ? `Letzte Sicherung: ${dateFormat.format(new Date(lastBackupAt))}`
              : 'Noch keine Sicherung vorhanden.'}
          </p>
          <Button className="w-full" disabled={isPending} onClick={() => mutate()}>
            {isPending ? 'Wird gesichert …' : 'Jetzt sichern'}
          </Button>
        </>
      )}
      {error && <ErrorMessage>{errorText(error)}</ErrorMessage>}
    </Sheet>
  );
}
