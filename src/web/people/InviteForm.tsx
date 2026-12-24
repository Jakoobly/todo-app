import { useMutation } from '@tanstack/react-query';
import { createdLinkSchema } from '../../shared/people.ts';
import { api, errorText } from '../api/client.ts';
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

  if (data) return <OneTimeLink link={data} purpose="Einladung zur To-do-App" />;
  return (
    <form
      className="space-y-4"
      onSubmit={(event) => {
        event.preventDefault();
        mutate(formText(event.currentTarget)('label'));
      }}
    >
      <TextField
        label="Für wen? (optional)"
        name="label"
        maxLength={80}
        autoComplete="off"
        hint="Nur eine Notiz für dich, damit du offene Einladungen zuordnen kannst."
      />
      {error && <ErrorMessage>{errorText(error)}</ErrorMessage>}
      <Button type="submit" variant="primary" disabled={isPending} className="w-full">
        Link erstellen
      </Button>
    </form>
  );
}
