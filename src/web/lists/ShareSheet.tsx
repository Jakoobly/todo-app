import { useMutation, useQuery } from '@tanstack/react-query';
import { Link2, LogOut, UserPlus } from 'lucide-react';
import { useState } from 'react';
import { useNavigate } from 'react-router';
import type { List, Member, ShareRole } from '../../shared/lists.ts';
import { errorText } from '../api/client.ts';
import { useMe } from '../auth/me.ts';
import { t } from '../i18n/language.ts';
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
  roleLabel,
  shareLinkQuery,
} from './sharing.ts';

const roleOptions = () =>
  (['edit', 'view'] as const).map((value) => ({ value, label: roleLabel(value) }));

type ShareSheetProps = { list: List; onClose: () => void };

/** The owner decides who takes part. Everyone else sees the members and can leave. */
export function ShareSheet({ list, onClose }: ShareSheetProps) {
  const isOwner = list.role === 'owner';
  return (
    <Sheet open title={isOwner ? t('common.share') : t('sharing.members')} onClose={onClose}>
      <ul aria-label={t('sharing.members')} className="rows rounded-card bg-surface shadow-card">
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
  const name = member.id === me.id ? t('sharing.you', { name: member.name }) : member.name;

  return (
    <li className="px-4">
      <div className="flex min-h-12 items-center gap-3">
        <span className="min-w-0 flex-1 wrap-anywhere">{name}</span>
        {canChange && member.role !== 'owner' ? (
          <select
            aria-label={t('sharing.rightsOf', { name: member.name })}
            value={member.role}
            disabled={isPending}
            onChange={({ target: { value } }) => {
              if (value === 'remove') setAsking(true);
              else if (value === 'view' || value === 'edit') mutate(value);
            }}
            className="-mr-2 min-h-11 cursor-pointer rounded-control bg-surface px-2 text-base text-secondary"
          >
            {roleOptions().map(({ value, label }) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
            <option value="remove">{t('sharing.removeChoice')}</option>
          </select>
        ) : (
          <span className="text-secondary">{roleLabel(member.role)}</span>
        )}
      </div>
      {error && <ErrorMessage>{errorText(error)}</ErrorMessage>}
      <Dialog
        open={asking}
        title={t('sharing.removeTitle', { name: member.name })}
        onClose={() => setAsking(false)}
        actions={
          <>
            <Button onClick={() => setAsking(false)}>{t('common.cancel')}</Button>
            <Button variant="danger" disabled={isPending} onClick={() => mutate('remove')}>
              {t('common.remove')}
            </Button>
          </>
        }
      >
        {t('sharing.removeText')}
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
    <DetailRow icon={UserPlus} label={t('sharing.addPerson')}>
      {available.length === 0 ? (
        <p className="text-secondary">{t('sharing.nobodyLeft')}</p>
      ) : (
        <div className="space-y-4">
          <Select
            label={t('sharing.person')}
            value={userId}
            onChange={({ target }) => setUserId(target.value)}
          >
            <option value="">{t('sharing.choose')}</option>
            {available.map(({ id, name }) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </Select>
          <Segmented
            legend={t('sharing.may')}
            name="member-role"
            options={roleOptions()}
            value={role}
            onChange={setRole}
          />
          <Button
            variant="primary"
            className="w-full"
            disabled={!userId || isPending}
            onClick={() => mutate()}
          >
            {t('sharing.add')}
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
      label={t('links.link')}
      value={link ? t(`sharing.linkActive.${link.role}`) : ''}
    >
      <div className="space-y-4">
        {/* Changing the members can end the link. */}
        {create.data && link !== null ? (
          <ShareLink
            url={create.data.url}
            purpose={t('sharing.sharedList')}
            hint={t('sharing.linkHint')}
          />
        ) : (
          <>
            <Segmented
              legend={t('sharing.linkRight')}
              name="link-role"
              options={roleOptions()}
              value={role}
              onChange={setRole}
            />
            <Button className="w-full" disabled={create.isPending} onClick={() => create.mutate()}>
              {link ? t('sharing.replaceLink') : t('links.create')}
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
            {t('sharing.endLink')}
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
      showToast({ text: t('sharing.left') });
    },
    onError: () => setAsking(false),
  });

  return (
    <>
      <Button variant="danger" className="w-full" onClick={() => setAsking(true)}>
        <LogOut aria-hidden size={18} /> {t('sharing.leave')}
      </Button>
      {error && <ErrorMessage>{errorText(error)}</ErrorMessage>}
      <Dialog
        open={asking}
        title={t('sharing.leaveTitle', { name: list.name })}
        onClose={() => setAsking(false)}
        actions={
          <>
            <Button onClick={() => setAsking(false)}>{t('common.cancel')}</Button>
            <Button variant="danger" disabled={isPending} onClick={() => mutate()}>
              {t('sharing.leaveConfirm')}
            </Button>
          </>
        }
      >
        {t('sharing.leaveText')}
      </Dialog>
    </>
  );
}
