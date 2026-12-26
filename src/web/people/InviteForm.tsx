import { useMutation } from '@tanstack/react-query';
import { createdLinkSchema } from '../../shared/people.ts';
import { api, errorText } from '../api/client.ts';
import { t } from '../i18n/language.ts';
import { Button } from '../ui/Button.tsx';
import { ErrorMessage } from '../ui/Feedback.tsx';
import { formText } from '../ui/form.ts';
import { TextField } from '../ui/TextField.tsx';
import { OneTimeLink } from './OneTimeLink.tsx';

export function InviteForm({ onCreated }: { onCreated: () => Promise<void> }) {
  const { mutate, data, error, isPending } = useMutation({
    mutationFn: (label: string) =>
      api('/admin/invitations', createdLinkSchema, { method: 'POST', body: { label } }),
    onSuccess: onCreated,
  });

  if (data) return <OneTimeLink link={data} purpose={t('people.invitationPurpose')} />;
  return (
    <form
      className="space-y-4"
      onSubmit={(event) => {
        event.preventDefault();
        mutate(formText(event.currentTarget)('label'));
      }}
    >
      <TextField
        label={t('people.forWhom')}
        name="label"
        maxLength={80}
        autoComplete="off"
        hint={t('people.forWhomHint')}
      />
      {error && <ErrorMessage>{errorText(error)}</ErrorMessage>}
      <Button type="submit" variant="primary" disabled={isPending} className="w-full">
        {t('links.create')}
      </Button>
    </form>
  );
}
