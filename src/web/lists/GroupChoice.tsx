import { useMutation, useQuery } from '@tanstack/react-query';
import type { List } from '../../shared/lists.ts';
import { errorText } from '../api/client.ts';
import { t } from '../i18n/language.ts';
import { ErrorMessage } from '../ui/Feedback.tsx';
import { Select } from '../ui/fields.tsx';
import { chooseGroup, groupsQuery } from './queries.ts';

/** Puts the list into a group at once. Only appears once there is one. */
export function GroupChoice({ list }: { list: List }) {
  const { data: groups = [] } = useQuery(groupsQuery);
  const { mutate, variables, error, isPending } = useMutation({
    mutationFn: (groupId: string) => chooseGroup(list.id, groupId || null),
  });
  if (groups.length === 0) return null;
  return (
    <>
      <Select
        label={t('lists.groupChoice')}
        value={isPending ? variables : (list.groupId ?? '')}
        onChange={(event) => mutate(event.target.value)}
      >
        <option value="">{t('lists.noGroup')}</option>
        {groups.map(({ id, name }) => (
          <option key={id} value={id}>
            {name}
          </option>
        ))}
      </Select>
      {error && <ErrorMessage>{errorText(error)}</ErrorMessage>}
    </>
  );
}
