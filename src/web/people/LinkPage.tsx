import { useMutation, useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { z } from 'zod';
import { passwordMaxLength, passwordMinLength } from '../../shared/account.ts';
import { linkInfoSchema } from '../../shared/people.ts';
import { api, errorText } from '../api/client.ts';
import { AuthPage } from '../auth/AuthPage.tsx';
import { meQuery, queryClient } from '../auth/queries.ts';
import { t } from '../i18n/language.ts';
import { Button } from '../ui/Button.tsx';
import { ErrorMessage, Loading } from '../ui/Feedback.tsx';
import { formText } from '../ui/form.ts';
import { TextField } from '../ui/TextField.tsx';

/** Opens invitations and password links. The token stands after "#" and is only sent in a body. */
export function LinkPage() {
  const [token] = useState(() => window.location.hash.slice(1));
  const { data, error, isPending } = useQuery({
    queryKey: ['link', token],
    queryFn: () => api('/links/check', linkInfoSchema, { method: 'POST', body: { token } }),
    // Checking again after the link was used would replace the form with an error.
    staleTime: Number.POSITIVE_INFINITY,
    gcTime: 0,
  });

  if (isPending) return <Loading />;
  if (error) {
    return (
      <AuthPage title={t('links.open')}>
        <ErrorMessage>{errorText(error)}</ErrorMessage>
        <Link to="/heute" className="mt-4 inline-flex min-h-11 items-center underline">
          {t('links.toApp')}
        </Link>
      </AuthPage>
    );
  }
  return data.kind === 'invitation' ? (
    <JoinForm token={token} />
  ) : (
    <ResetForm token={token} name={data.name} />
  );
}

function JoinForm({ token }: { token: string }) {
  const navigate = useNavigate();
  const { mutate, error, isPending } = useMutation({
    mutationFn: (body: { name: string; email: string; password: string }) =>
      api('/links/accept', z.unknown(), { method: 'POST', body: { token, ...body } }),
    onSuccess: async () => {
      await queryClient.invalidateQueries(meQuery);
      await navigate('/heute', { replace: true });
    },
  });

  return (
    <AuthPage title={t('links.welcome')}>
      <p className="mb-5 text-secondary">{t('links.welcomeText')}</p>
      <form
        className="space-y-4"
        onSubmit={(event) => {
          event.preventDefault();
          const text = formText(event.currentTarget);
          mutate({ name: text('name'), email: text('email').trim(), password: text('password') });
        }}
      >
        <TextField
          label={t('common.name')}
          name="name"
          autoComplete="name"
          maxLength={80}
          required
        />
        <TextField
          label={t('auth.email')}
          name="email"
          type="email"
          autoComplete="username"
          autoCapitalize="none"
          hint={t('links.emailHint')}
          required
        />
        <NewPasswordField />
        {error && <ErrorMessage>{errorText(error)}</ErrorMessage>}
        <Button type="submit" variant="primary" disabled={isPending} className="w-full">
          {t('links.createAccount')}
        </Button>
      </form>
    </AuthPage>
  );
}

function ResetForm({ token, name }: { token: string; name: string | null }) {
  const navigate = useNavigate();
  const { mutate, error, isPending } = useMutation({
    mutationFn: (password: string) =>
      api('/links/reset', z.unknown(), { method: 'POST', body: { token, password } }),
    onSuccess: async () => {
      queryClient.setQueryData(meQuery.queryKey, null);
      await navigate('/heute', { replace: true });
    },
  });

  return (
    <AuthPage title={t('account.newPassword')}>
      <p className="mb-5 text-secondary">
        {name ? t('links.resetTextFor', { name }) : t('links.resetText')}
      </p>
      <form
        className="space-y-4"
        onSubmit={(event) => {
          event.preventDefault();
          mutate(formText(event.currentTarget)('password'));
        }}
      >
        <NewPasswordField />
        {error && <ErrorMessage>{errorText(error)}</ErrorMessage>}
        <Button type="submit" variant="primary" disabled={isPending} className="w-full">
          {t('links.savePassword')}
        </Button>
      </form>
    </AuthPage>
  );
}

const NewPasswordField = () => (
  <TextField
    label={t('auth.password')}
    name="password"
    type="password"
    autoComplete="new-password"
    hint={t('links.passwordHint', { min: passwordMinLength })}
    minLength={passwordMinLength}
    maxLength={passwordMaxLength}
    required
  />
);
