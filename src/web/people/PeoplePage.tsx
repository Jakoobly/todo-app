import { useMutation, useQuery } from '@tanstack/react-query';
import { UserPlus } from 'lucide-react';
import { useState } from 'react';
import { z } from 'zod';
import {
  type CreatedLink,
  createdLinkSchema,
  type Invitation,
  peopleSchema,
  type Person,
} from '../../shared/people.ts';
import { api, errorText } from '../api/client.ts';
import { queryClient } from '../auth/queries.ts';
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
const dateFormat = new Intl.DateTimeFormat('de-DE', { day: 'numeric', month: 'long' });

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
    <Page title="Personen">
      {isPending && <Loading />}
      {error && <ErrorMessage onRetry={() => void refetch()}>{errorText(error)}</ErrorMessage>}
      {data && (
        <div className="space-y-8">
          <Button variant="primary" onClick={() => setOpen({ sheet: 'invite' })}>
            <UserPlus aria-hidden size={18} />
            Person einladen
          </Button>
          <List>
            {data.people.map((person) => (
              <ListRow
                key={person.id}
                title={person.name}
                detail={person.role === 'admin' ? 'Verwaltung' : person.email}
                onOpen={() => setOpen({ sheet: 'person', person })}
              />
            ))}
          </List>
          {data.invitations.length > 0 && (
            <section>
              <h2 className="mb-2 text-sm text-secondary">Offene Einladungen</h2>
              <List>
                {data.invitations.map((invitation) => (
                  <ListRow
                    key={invitation.id}
                    title={invitation.label || 'Ohne Notiz'}
                    detail={`Gültig bis ${dateFormat.format(new Date(invitation.expiresAt))}`}
                    onOpen={() => setOpen({ sheet: 'invitation', invitation })}
                  />
                ))}
              </List>
            </section>
          )}
        </div>
      )}

      {open?.sheet === 'invite' && (
        <Sheet open title="Einladen" onClose={close}>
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
        <OneTimeLink link={link} purpose="Neues Passwort für die To-do-App" />
      ) : (
        <Button className="w-full" disabled={reset.isPending} onClick={() => reset.mutate()}>
          Link für neues Passwort erstellen
        </Button>
      )}
      {person.role !== 'admin' && (
        <Button variant="danger" className="w-full" onClick={() => setAsking(true)}>
          Person entfernen
        </Button>
      )}
      {error && <ErrorMessage>{errorText(error)}</ErrorMessage>}
      <Dialog
        open={asking}
        title={`${person.name} entfernen?`}
        onClose={() => setAsking(false)}
        actions={
          <>
            <Button onClick={() => setAsking(false)}>Abbrechen</Button>
            <Button variant="danger" disabled={remove.isPending} onClick={() => remove.mutate()}>
              Entfernen
            </Button>
          </>
        }
      >
        Die Person wird sofort überall abgemeldet. Geteilte Listen gehen an ein anderes Mitglied,
        ihre privaten Listen werden nach 30 Tagen gelöscht.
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
    <Sheet open title={invitation.label || 'Einladung'} onClose={onClose}>
      <p className="text-secondary">
        Der Link wurde nur beim Erstellen angezeigt. Ist er verloren, ziehe diese Einladung zurück
        und erstelle eine neue.
      </p>
      <Button variant="danger" className="w-full" disabled={isPending} onClick={() => mutate()}>
        Einladung zurückziehen
      </Button>
      {error && <ErrorMessage>{errorText(error)}</ErrorMessage>}
    </Sheet>
  );
}
