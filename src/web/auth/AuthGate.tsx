import { useQuery } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { errorText } from '../api/client.ts';
import { t } from '../i18n/language.ts';
import { ErrorMessage, Loading } from '../ui/Feedback.tsx';
import { AuthPage } from './AuthPage.tsx';
import { MeContext } from './me.ts';
import { meQuery } from './queries.ts';
import { SignInForm } from './SignInForm.tsx';
import { TwoFactorSetup } from './TwoFactorSetup.tsx';

/** Shows the app to signed-in people only. The server checks every request on its own as well. */
export function AuthGate({ children }: { children: ReactNode }) {
  const { data: me, error, isPending, refetch } = useQuery(meQuery);

  if (isPending) return <Loading />;
  if (me === undefined) {
    return (
      <AuthPage title="To-dos">
        <ErrorMessage onRetry={() => void refetch()}>{errorText(error)}</ErrorMessage>
      </AuthPage>
    );
  }
  if (me === null) {
    return (
      <AuthPage title={t('auth.signIn')}>
        <SignInForm />
      </AuthPage>
    );
  }
  if (me.role === 'admin' && !me.twoFactorEnabled) {
    return (
      <AuthPage title={t('auth.protect')}>
        <p className="mb-5 text-secondary">{t('auth.protectText')}</p>
        <TwoFactorSetup />
      </AuthPage>
    );
  }
  return <MeContext value={me}>{children}</MeContext>;
}
