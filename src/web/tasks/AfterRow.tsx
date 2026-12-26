import { useQuery } from '@tanstack/react-query';
import { Lock } from 'lucide-react';
import type { Task } from '../../shared/tasks.ts';
import { errorText } from '../api/client.ts';
import { t } from '../i18n/language.ts';
import { DetailRow } from '../ui/DetailRow.tsx';
import { ErrorMessage, Loading } from '../ui/Feedback.tsx';
import { candidatesQuery } from './queries.ts';

type AfterRowProps = { task: Task; value: string[]; onChange: (after: string[]) => void };

/** Which tasks have to be done first. */
export function AfterRow({ task, value, onChange }: AfterRowProps) {
  const { data = [], error, isPending } = useQuery(candidatesQuery(task.id));
  // What is chosen already stays in the choice, also when it is done.
  const chosen = task.after.filter(({ id }) => !data.some((other) => other.id === id));
  const options = [...chosen.map(({ id, title }) => ({ id, title, goal: null })), ...data];
  const titles = options.filter(({ id }) => value.includes(id)).map(({ title }) => title);

  return (
    <DetailRow icon={Lock} label={t('task.after')} value={titles.join(', ')}>
      {isPending && <Loading />}
      {error && <ErrorMessage>{errorText(error)}</ErrorMessage>}
      {data && options.length === 0 && !isPending && (
        <p className="text-sm text-secondary">{t('task.afterEmpty')}</p>
      )}
      <fieldset className="max-h-72 overflow-y-auto">
        <legend className="sr-only">{t('task.after')}</legend>
        {options.map(({ id, title, goal }) => (
          <label key={id} className="flex min-h-11 cursor-pointer items-center gap-3 py-1">
            <input
              type="checkbox"
              name="after"
              value={id}
              checked={value.includes(id)}
              onChange={(event) =>
                onChange(
                  event.target.checked ? [...value, id] : value.filter((other) => other !== id),
                )
              }
              className="size-5 shrink-0 accent-primary"
            />
            <span className="min-w-0 wrap-anywhere">
              {title}
              {goal && <span className="block text-sm text-secondary">{goal}</span>}
            </span>
          </label>
        ))}
      </fieldset>
    </DetailRow>
  );
}
