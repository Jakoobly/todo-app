import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import { ApiError, errorText } from '../api/client.ts';
import { Button } from '../ui/Button.tsx';
import { ErrorMessage } from '../ui/Feedback.tsx';
import { formText } from '../ui/form.ts';
import { TextField } from '../ui/TextField.tsx';
import { type CodeKind, meQuery, queryClient, verifyCode } from './queries.ts';

const messageFor = (error: Error) =>
  error instanceof ApiError && error.status > 0 && error.status < 429
    ? 'Der Code stimmt nicht oder ist abgelaufen.'
    : errorText(error);

type CodeFormProps = {
  onCancel?: () => void;
  /** During setup a backup code would prove nothing, so only the app counts. */
  setup?: boolean;
};

export function CodeForm({ onCancel, setup = false }: CodeFormProps) {
  const [kind, setKind] = useState<CodeKind>('totp');
  const { mutate, error, isPending, reset } = useMutation({
    mutationFn: (code: string) => verifyCode(kind, code),
    onSuccess: () => queryClient.invalidateQueries(meQuery),
  });

  return (
    <form
      className="space-y-4"
      onSubmit={(event) => {
        event.preventDefault();
        mutate(formText(event.currentTarget)('code').replaceAll(' ', ''));
      }}
    >
      {kind === 'totp' ? (
        <TextField
          key="totp"
          label="Code aus der Authenticator-App"
          name="code"
          inputMode="numeric"
          autoComplete="one-time-code"
          pattern="[0-9 ]{6,7}"
          required
        />
      ) : (
        <TextField
          key="backup-code"
          label="Ersatzcode"
          name="code"
          hint="Jeder Ersatzcode funktioniert nur einmal."
          autoComplete="off"
          autoCapitalize="none"
          required
        />
      )}
      {error && <ErrorMessage>{messageFor(error)}</ErrorMessage>}
      <Button type="submit" variant="primary" disabled={isPending} className="w-full">
        {setup ? 'Bestätigen' : 'Weiter'}
      </Button>
      {!setup && (
        <Button
          variant="plain"
          className="w-full"
          onClick={() => {
            reset();
            setKind(kind === 'totp' ? 'backup-code' : 'totp');
          }}
        >
          {kind === 'totp' ? 'Ersatzcode verwenden' : 'Authenticator-App verwenden'}
        </Button>
      )}
      {onCancel && (
        <Button variant="plain" className="w-full" onClick={onCancel}>
          Zurück
        </Button>
      )}
    </form>
  );
}
