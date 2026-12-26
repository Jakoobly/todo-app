import { useState } from 'react';
import { z } from 'zod';
import { meSchema, passwordMaxLength, passwordMinLength } from '../../shared/account.ts';
import { api, errorText } from '../api/client.ts';
import { t } from '../i18n/language.ts';
import { ErrorMessage } from '../ui/Feedback.tsx';
import { FormSheet } from '../ui/FormSheet.tsx';
import { List, ListRow } from '../ui/ListRow.tsx';
import { Sheet } from '../ui/Sheet.tsx';
import { TextField } from '../ui/TextField.tsx';
import { useMe } from './me.ts';
import { meQuery, queryClient, useSignOut } from './queries.ts';
import { TwoFactorSetup } from './TwoFactorSetup.tsx';

export function AccountSettings() {
  const me = useMe();
  const signOut = useSignOut();
  const [sheet, setSheet] = useState<'name' | 'password' | 'two-factor'>();
  const close = () => setSheet(undefined);

  return (
    <section>
      <h2 className="mb-2 text-sm text-secondary">{t('account.title')}</h2>
      <List>
        <ListRow title={t('common.name')} detail={me.name} onOpen={() => setSheet('name')} />
        <ListRow title={t('account.changePassword')} onOpen={() => setSheet('password')} />
        {me.twoFactorEnabled ? (
          <ListRow title={t('account.secondFactor')} detail={t('account.secondFactorOn')} />
        ) : (
          <ListRow
            title={t('account.secondFactor')}
            detail={t('account.secondFactorOff')}
            onOpen={() => setSheet('two-factor')}
          />
        )}
        <ListRow
          title={t('auth.signOut')}
          detail={me.email}
          plain
          onOpen={() => signOut.mutate()}
        />
      </List>
      {signOut.error && <ErrorMessage>{errorText(signOut.error)}</ErrorMessage>}

      {sheet === 'name' && <NameSheet name={me.name} onClose={close} />}
      {sheet === 'password' && <PasswordSheet email={me.email} onClose={close} />}
      {sheet === 'two-factor' && !me.twoFactorEnabled && (
        <Sheet open title={t('account.secondFactor')} onClose={close}>
          <TwoFactorSetup />
        </Sheet>
      )}
    </section>
  );
}

function NameSheet({ name, onClose }: { name: string; onClose: () => void }) {
  return (
    <FormSheet
      title={t('common.name')}
      onClose={onClose}
      save={async (text) => {
        const me = await api('/me', meSchema, { method: 'PATCH', body: { name: text('name') } });
        queryClient.setQueryData(meQuery.queryKey, me);
      }}
    >
      <TextField
        label={t('common.name')}
        name="name"
        defaultValue={name}
        autoComplete="name"
        maxLength={80}
        required
      />
    </FormSheet>
  );
}

function PasswordSheet({ email, onClose }: { email: string; onClose: () => void }) {
  return (
    <FormSheet
      title={t('auth.password')}
      onClose={onClose}
      save={(text) =>
        api('/me/password', z.unknown(), {
          method: 'POST',
          body: { currentPassword: text('current'), newPassword: text('new') },
        })
      }
    >
      {/* Tells password managers which account the new password belongs to. */}
      <input type="text" name="username" autoComplete="username" value={email} readOnly hidden />
      <TextField
        label={t('account.currentPassword')}
        name="current"
        type="password"
        autoComplete="current-password"
        required
      />
      <TextField
        label={t('account.newPassword')}
        name="new"
        type="password"
        autoComplete="new-password"
        hint={t('account.newPasswordHint', { min: passwordMinLength })}
        minLength={passwordMinLength}
        maxLength={passwordMaxLength}
        required
      />
    </FormSheet>
  );
}
