import { useMutation, useQuery } from '@tanstack/react-query';
import { ChevronRight, DatabaseBackup } from 'lucide-react';
import { useState } from 'react';
import { dateAndTime } from '../i18n/dates.ts';
import { type BackupStatus, backupStatusSchema } from '../../shared/backup.ts';
import { api, errorText } from '../api/client.ts';
import { queryClient } from '../auth/queries.ts';
import { t } from '../i18n/language.ts';
import { Button } from '../ui/Button.tsx';
import { ErrorMessage } from '../ui/Feedback.tsx';
import { Sheet } from '../ui/Sheet.tsx';

const queryKey = ['backup'];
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
        <span className="flex-1">{t('backup.title')}</span>
        <span className={alarming ? 'text-danger' : 'text-secondary'}>
          {data ? t(`backup.${data.state}`) : error ? t('backup.unknown') : ''}
        </span>
        <ChevronRight aria-hidden size={18} className="text-secondary" />
      </button>
      {open && data && <BackupSheet status={data} onClose={() => setOpen(false)} />}
    </>
  );
}

function BackupSheet({ status, onClose }: { status: BackupStatus; onClose: () => void }) {
  const { mutate, error, isPending } = useMutation({
    mutationFn: () =>
      api('/admin/backup', backupStatusSchema, { method: 'POST', timeoutMs: 10 * 60_000 }),
    onSuccess: (result) => queryClient.setQueryData(queryKey, result),
  });
  const { state, lastBackupAt } = status;

  return (
    <Sheet open title={t('backup.title')} onClose={onClose}>
      {state === 'off' ? (
        <p>{t('backup.offText')}</p>
      ) : (
        <>
          {state === 'failed' && <ErrorMessage>{t('backup.failedText')}</ErrorMessage>}
          <p className="text-secondary">
            {lastBackupAt
              ? t('backup.last', { date: dateAndTime(lastBackupAt) })
              : t('backup.none')}
          </p>
          <Button className="w-full" disabled={isPending} onClick={() => mutate()}>
            {isPending ? t('backup.running') : t('backup.now')}
          </Button>
        </>
      )}
      {error && <ErrorMessage>{errorText(error)}</ErrorMessage>}
    </Sheet>
  );
}
