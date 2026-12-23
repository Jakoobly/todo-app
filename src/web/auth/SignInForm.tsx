import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import { ApiError, errorText } from '../api/client.ts';
import { Button } from '../ui/Button.tsx';
import { ErrorMessage } from '../ui/Feedback.tsx';
import { formText } from '../ui/form.ts';
import { TextField } from '../ui/TextField.tsx';
import { CodeForm } from './CodeForm.tsx';
import { meQuery, queryClient, signIn } from './queries.ts';

const messageFor = (error: Error) =>
  error instanceof ApiError && error.status === 401
    ? 'E-Mail oder Passwort stimmt nicht.'
    : errorText(error);

export function SignInForm() {
  const [needsCode, setNeedsCode] = useState(false);
  const { mutate, error, isPending } = useMutation({
    mutationFn: signIn,
    onSuccess: async ({ twoFactorRedirect }) => {
      if (twoFactorRedirect) setNeedsCode(true);
      else await queryClient.invalidateQueries(meQuery);
    },
  });

  if (needsCode) return <CodeForm onCancel={() => setNeedsCode(false)} />;

  return (
    <form
      className="space-y-4"
      onSubmit={(event) => {
        event.preventDefault();
        const text = formText(event.currentTarget);
        mutate({ email: text('email').trim(), password: text('password') });
      }}
    >
      <TextField
        label="E-Mail"
        name="email"
        type="email"
        autoComplete="username"
        autoCapitalize="none"
        required
      />
      <TextField
        label="Passwort"
        name="password"
        type="password"
        autoComplete="current-password"
        required
      />
      {error && <ErrorMessage>{messageFor(error)}</ErrorMessage>}
      <Button type="submit" variant="primary" disabled={isPending} className="w-full">
        Anmelden
      </Button>
      <p className="text-sm text-secondary">
        Passwort vergessen? Bitte die Person, die dich eingeladen hat, um einen neuen Link.
      </p>
    </form>
  );
}
