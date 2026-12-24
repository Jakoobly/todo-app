import { useMutation, useQuery } from '@tanstack/react-query';
import { Link2, LogOut, UserPlus } from 'lucide-react';
import { useState } from 'react';
import { useNavigate } from 'react-router';
import type { List, Member, ShareRole } from '../../shared/lists.ts';
import { errorText } from '../api/client.ts';
import { useMe } from '../auth/me.ts';
import { ShareLink } from '../people/ShareLink.tsx';
import { Button } from '../ui/Button.tsx';
import { DetailGroup, DetailRow } from '../ui/DetailRow.tsx';
import { Dialog } from '../ui/Dialog.tsx';
import { ErrorMessage } from '../ui/Feedback.tsx';
import { Select } from '../ui/fields.tsx';
import { Segmented } from '../ui/Segmented.tsx';
import { Sheet } from '../ui/Sheet.tsx';
import { showToast } from '../ui/Toast.tsx';
import { refreshAll } from './queries.ts';
import {
  addMember,
  changeRole,
  contactsQuery,
  createShareLink,
  removeMember,
  revokeShareLink,
  roleLabels,
  shareLinkQuery,
} from './sharing.ts';

const roleOptions = [
  { value: 'edit', label: 'Bearbeiten' },
  { value: 'view', label: 'Nur ansehen' },
] as const;

type ShareSheetProps = { list: List; onClose: () => void };

/** The owner decides who takes part. Everyone else sees the members and can leave. */
export function ShareSheet({ list, onClose }: ShareSheetProps) {
  const isOwner = list.role === 'owner';
  return (
    <Sheet open title={isOwner ? 'Teilen' : 'Mitglieder'} onClose={onClose}>
      <ul aria-label="Mitglieder" className="divide-y divide-line rounded-card bg-surface">
        {list.members.map((member) => (
          <MemberRow key={member.id} list={list} member={member} canChange={isOwner} />
        ))}
      </ul>
      {isOwner ? (
        <DetailGroup>
          <AddPerson list={list} />
          <LinkRow listId={list.id} />
        </DetailGroup>
      ) : (
        <LeaveButton list={list} />
      )}
    </Sheet>
  );
}

type MemberRowProps = { list: List; member: Member; canChange: boolean };

function MemberRow({ list, member, canChange }: MemberRowProps) {
  const me = useMe();
  const [asking, setAsking] = useState(false);
  const { mutate, error, isPending } = useMutation({
    mutationFn: (action: ShareRole | 'remove') =>
      action === 'remove'
        ? removeMember(list.id, member.id)
        : changeRole(list.id, member.id, action),
    onSettled: () => setAsking(false),
  });
  const name = member.id === me.id ? `${member.name} (du)` : member.name;

  return (
    <li className="px-4">
      <div className="flex min-h-12 items-center gap-3">
        <span className="min-w-0 flex-1 wrap-anywhere">{name}</span>
        {canChange && member.role !== 'owner' ? (
          <select
            aria-label={`Rechte von ${member.name}`}
            value={member.role}
            disabled={isPending}
            onChange={({ target: { value } }) => {
              if (value === 'remove') setAsking(true);
              else if (value === 'view' || value === 'edit') mutate(value);
            }}
            className="-mr-2 min-h-11 cursor-pointer rounded-control bg-surface px-2 text-base text-secondary"
          >
            {roleOptions.map(({ value, label }) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
            <option value="remove">Entfernen …</option>
          </select>
        ) : (
          <span className="text-secondary">{roleLabels[member.role]}</span>
        )}
      </div>
      {error && <ErrorMessage>{errorText(error)}</ErrorMessage>}
      <Dialog
        open={asking}
        title={`${member.name} entfernen?`}
        onClose={() => setAsking(false)}
        actions={
          <>
            <Button onClick={() => setAsking(false)}>Abbrechen</Button>
            <Button variant="danger" disabled={isPending} onClick={() => mutate('remove')}>
              Entfernen
            </Button>
          </>
        }
      >
        Die Liste verschwindet dort sofort. Ein offener Link gilt danach nicht mehr.
      </Dialog>
    </li>
  );
}

function AddPerson({ list }: { list: List }) {
  const [userId, setUserId] = useState('');
  const [role, setRole] = useState<ShareRole>('edit');
  const { data: contacts = [], error: loadError } = useQuery(contactsQuery);
  const { mutate, error, isPending } = useMutation({
    mutationFn: () => addMember(list.id, userId, role),
    onSuccess: () => setUserId(''),
  });
  const joined = new Set(list.members.map(({ id }) => id));
  const available = contacts.filter(({ id }) => !joined.has(id));
  const problem = loadError ?? error;

  return (
    <DetailRow icon={UserPlus} label="Person hinzufügen">
      {available.length === 0 ? (
        <p className="text-secondary">Es gibt gerade niemanden, der noch nicht dabei ist.</p>
      ) : (
        <div className="space-y-4">
          <Select label="Person" value={userId} onChange={({ target }) => setUserId(target.value)}>
            <option value="">Auswählen …</option>
            {available.map(({ id, name }) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </Select>
          <Segmented
            legend="Darf"
            name="member-role"
            options={roleOptions}
            value={role}
            onChange={setRole}
          />
          <Button
            variant="primary"
            className="w-full"
            disabled={!userId || isPending}
            onClick={() => mutate()}
          >
            Hinzufügen
          </Button>
        </div>
      )}
      {problem && <ErrorMessage>{errorText(problem)}</ErrorMessage>}
    </DetailRow>
  );
}

function LinkRow({ listId }: { listId: string }) {
  const [role, setRole] = useState<ShareRole>('edit');
  const { data: link, error: loadError } = useQuery(shareLinkQuery(listId));
  const create = useMutation({ mutationFn: () => createShareLink(listId, role) });
  const revoke = useMutation({
    mutationFn: () => revokeShareLink(listId),
    onSuccess: () => create.reset(),
  });
  const error = loadError ?? create.error ?? revoke.error;

  return (
    <DetailRow
      icon={Link2}
      label="Link"
      value={link ? `Aktiv, ${roleLabels[link.role].toLowerCase()}` : ''}
    >
      <div className="space-y-4">
        {create.data ? (
          <ShareLink
            url={create.data.url}
            purpose="Gemeinsame Liste"
            hint="Gilt für alle mit einem Konto, bis du ihn beendest. Er wird nur jetzt angezeigt."
          />
        ) : (
          <>
            <Segmented
              legend="Wer den Link öffnet, darf"
              name="link-role"
              options={roleOptions}
              value={role}
              onChange={setRole}
            />
            <Button className="w-full" disabled={create.isPending} onClick={() => create.mutate()}>
              {link ? 'Durch neuen Link ersetzen' : 'Link erstellen'}
            </Button>
          </>
        )}
        {link && (
          <Button
            variant="danger"
            className="w-full"
            disabled={revoke.isPending}
            onClick={() => revoke.mutate()}
          >
            Link beenden
          </Button>
        )}
        {error && <ErrorMessage>{errorText(error)}</ErrorMessage>}
      </div>
    </DetailRow>
  );
}

function LeaveButton({ list }: { list: List }) {
  const me = useMe();
  const navigate = useNavigate();
  const [asking, setAsking] = useState(false);
  const { mutate, error, isPending } = useMutation({
    mutationFn: () => removeMember(list.id, me.id, { refresh: false }),
    onSuccess: async () => {
      await navigate('/listen', { replace: true });
      await refreshAll();
      showToast({ text: 'Du hast die Liste verlassen' });
    },
    onError: () => setAsking(false),
  });

  return (
    <>
      <Button variant="danger" className="w-full" onClick={() => setAsking(true)}>
        <LogOut aria-hidden size={18} /> Liste verlassen
      </Button>
      {error && <ErrorMessage>{errorText(error)}</ErrorMessage>}
      <Dialog
        open={asking}
        title={`„${list.name}“ verlassen?`}
        onClose={() => setAsking(false)}
        actions={
          <>
            <Button onClick={() => setAsking(false)}>Abbrechen</Button>
            <Button variant="danger" disabled={isPending} onClick={() => mutate()}>
              Verlassen
            </Button>
          </>
        }
      >
        Danach siehst du sie nur wieder, wenn du neu eingeladen wirst.
      </Dialog>
    </>
  );
}
