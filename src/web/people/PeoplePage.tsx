import { useMutation, useQuery } from '@tanstack/react-query';
import { UserPlus } from 'lucide-react';
import { useState } from 'react';
import { z } from 'zod';
import { dayOfMonth } from '../i18n/dates.ts';
import {
  type CreatedLink,
  createdLinkSchema,
  type Invitation,
  peopleSchema,
  type Person,
} from '../../shared/people.ts';
import { api, errorText } from '../api/client.ts';
import { queryClient } from '../auth/queries.ts';
import { t } from '../i18n/language.ts';
import { Page } from '../layout/Page.tsx';
import { Button } from '../ui/Button.tsx';
import { Dialog } from '../ui/Dialog.tsx';
import { ErrorMessage, Loading } from '../ui/Feedback.tsx';
import { List, ListRow } from '../ui/ListRow.tsx';
import { Sheet } from '../ui/Sheet.tsx';
import { OneTimeLink } from './OneTimeLink.tsx';
import { InviteForm } from './InviteForm.tsx';

const peopleKey = ['people'];
const refresh = () => queryClient.invalidateQueries({ queryKey: peopleKey });
type Open =
  | { sheet: 'invite' }
  | { sheet: 'person'; person: Person }
  | { sheet: 'invitation'; invitation: Invitation };

export function PeoplePage() {
  const [open, setOpen] = useState<Open>();
  const { data, error, isPending, refetch } = useQuery({
    queryKey: peopleKey,
    queryFn: () => api('/admin/people', peopleSchema),
  });
  const close = () => setOpen(undefined);

  return (
    <Page title={t('people.title')}>
      {isPending && <Loading />}
      {error && <ErrorMessage onRetry={() => void refetch()}>{errorText(error)}</ErrorMessage>}
      {data && (
        <div className="space-y-8">
          <Button variant="primary" onClick={() => setOpen({ sheet: 'invite' })}>
            <UserPlus aria-hidden size={18} />
            {t('people.invitePerson')}
          </Button>
          <List>
            {data.people.map((person) => (
              <ListRow
                key={person.id}
                title={person.name}
                detail={person.role === 'admin' ? t('people.admin') : person.email}
                onOpen={() => setOpen({ sheet: 'person', person })}
              />
            ))}
          </List>
          {data.invitations.length > 0 && (
            <section>
              <h2 className="mb-2 text-sm text-secondary">{t('people.openInvitations')}</h2>
              <List>
                {data.invitations.map((invitation) => (
                  <ListRow
                    key={invitation.id}
                    title={invitation.label || t('people.noNote')}
                    detail={t('people.validUntil', {
                      date: dayOfMonth(new Date(invitation.expiresAt)),
                    })}
                    onOpen={() => setOpen({ sheet: 'invitation', invitation })}
                  />
                ))}
              </List>
            </section>
          )}
        </div>
      )}

      {open?.sheet === 'invite' && (
        <Sheet open title={t('people.invite')} onClose={close}>
          <InviteForm onCreated={refresh} />
        </Sheet>
      )}
      {open?.sheet === 'person' && <PersonSheet person={open.person} onClose={close} />}
      {open?.sheet === 'invitation' && (
        <InvitationSheet invitation={open.invitation} onClose={close} />
      )}
    </Page>
  );
}

function PersonSheet({ person, onClose }: { person: Person; onClose: () => void }) {
  const [asking, setAsking] = useState(false);
  const [link, setLink] = useState<CreatedLink>();
  const reset = useMutation({
    mutationFn: () =>
      api(`/admin/people/${person.id}/reset-link`, createdLinkSchema, { method: 'POST' }),
    onSuccess: setLink,
  });
  const remove = useMutation({
    mutationFn: () => api(`/admin/people/${person.id}`, z.unknown(), { method: 'DELETE' }),
    onSuccess: async () => {
      await refresh();
      onClose();
    },
    onError: () => setAsking(false),
  });
  const error = reset.error ?? remove.error;

  return (
    <Sheet open title={person.name} onClose={onClose}>
      <p className="text-center text-secondary">{person.email}</p>
      {link ? (
        <OneTimeLink link={link} purpose={t('people.passwordPurpose')} />
      ) : (
        <Button className="w-full" disabled={reset.isPending} onClick={() => reset.mutate()}>
          {t('people.createResetLink')}
        </Button>
      )}
      {person.role !== 'admin' && (
        <Button variant="danger" className="w-full" onClick={() => setAsking(true)}>
          {t('people.removePerson')}
        </Button>
      )}
      {error && <ErrorMessage>{errorText(error)}</ErrorMessage>}
      <Dialog
        open={asking}
        title={t('people.removeTitle', { name: person.name })}
        onClose={() => setAsking(false)}
        actions={
          <>
            <Button onClick={() => setAsking(false)}>{t('common.cancel')}</Button>
            <Button variant="danger" disabled={remove.isPending} onClick={() => remove.mutate()}>
              {t('common.remove')}
            </Button>
          </>
        }
      >
        {t('people.removeText')}
      </Dialog>
    </Sheet>
  );
}

type InvitationSheetProps = { invitation: Invitation; onClose: () => void };

function InvitationSheet({ invitation, onClose }: InvitationSheetProps) {
  const { mutate, error, isPending } = useMutation({
    mutationFn: () => api(`/admin/invitations/${invitation.id}`, z.unknown(), { method: 'DELETE' }),
    onSuccess: async () => {
      await refresh();
      onClose();
    },
  });
  return (
    <Sheet open title={invitation.label || t('people.invitation')} onClose={onClose}>
      <p className="text-secondary">{t('people.invitationText')}</p>
      <Button variant="danger" className="w-full" disabled={isPending} onClick={() => mutate()}>
        {t('people.withdraw')}
      </Button>
      {error && <ErrorMessage>{errorText(error)}</ErrorMessage>}
    </Sheet>
  );
}
