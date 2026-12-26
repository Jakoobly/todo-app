import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import { ApiError, errorText } from '../api/client.ts';
import { t } from '../i18n/language.ts';
import { Button } from '../ui/Button.tsx';
import { ErrorMessage } from '../ui/Feedback.tsx';
import { formText } from '../ui/form.ts';
import { TextField } from '../ui/TextField.tsx';
import { CodeForm } from './CodeForm.tsx';
import { QrCode } from './QrCode.tsx';
import { enableTwoFactor, type Enrolment } from './queries.ts';

/** Password, then QR code, then backup codes together with the first code as proof. */
export function TwoFactorSetup() {
  const [enrolment, setEnrolment] = useState<Enrolment>();
  const [scanned, setScanned] = useState(false);

  if (!enrolment) return <PasswordStep onDone={setEnrolment} />;
  if (!scanned) return <ScanStep uri={enrolment.totpURI} onDone={() => setScanned(true)} />;
  return (
    <div className="space-y-5">
      <div>
        <p>{t('auth.backupCodes')}</p>
        <ul className="mt-3 grid grid-cols-2 gap-2 rounded-card bg-surface shadow-card p-4 font-mono text-sm">
          {enrolment.backupCodes.map((code) => (
            <li key={code}>{code}</li>
          ))}
        </ul>
      </div>
      <CodeForm setup />
    </div>
  );
}

function PasswordStep({ onDone }: { onDone: (enrolment: Enrolment) => void }) {
  const { mutate, error, isPending } = useMutation({
    mutationFn: enableTwoFactor,
    onSuccess: onDone,
  });
  return (
    <form
      className="space-y-4"
      onSubmit={(event) => {
        event.preventDefault();
        mutate(formText(event.currentTarget)('password'));
      }}
    >
      <TextField
        label={t('auth.confirmPassword')}
        name="password"
        type="password"
        autoComplete="current-password"
        required
      />
      {error && (
        <ErrorMessage>
          {error instanceof ApiError && error.status === 400
            ? t('auth.passwordWrong')
            : errorText(error)}
        </ErrorMessage>
      )}
      <Button type="submit" variant="primary" disabled={isPending} className="w-full">
        {t('common.continue')}
      </Button>
    </form>
  );
}

function ScanStep({ uri, onDone }: { uri: string; onDone: () => void }) {
  return (
    <div className="space-y-4">
      <p>{t('auth.scan')}</p>
      <QrCode value={uri} label={t('auth.qrCode')} />
      <a href={uri} className="flex min-h-11 items-center justify-center underline">
        {t('auth.openHere')}
      </a>
      <p className="text-sm text-secondary">
        {t('auth.typeKey')}{' '}
        <code className="break-all text-primary">{new URL(uri).searchParams.get('secret')}</code>
      </p>
      <Button variant="primary" className="w-full" onClick={onDone}>
        {t('common.continue')}
      </Button>
    </div>
  );
}
