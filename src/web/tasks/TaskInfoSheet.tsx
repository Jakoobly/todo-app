import { useMutation, useQuery } from '@tanstack/react-query';
import type { Status, Task } from '../../shared/tasks.ts';
import { errorText } from '../api/client.ts';
import { useMe } from '../auth/me.ts';
import { listsQuery } from '../lists/queries.ts';
import { ErrorMessage } from '../ui/Feedback.tsx';
import { Segmented } from '../ui/Segmented.tsx';
import { Sheet } from '../ui/Sheet.tsx';
import { dueText } from './dueText.ts';
import { optionsOf, priorityLabels, statusLabels } from './labels.ts';
import { TaskExtras } from './TaskExtras.tsx';
import { updateTask } from './queries.ts';
import { repeatText } from './repeatDraft.ts';

type TaskInfoSheetProps = { current: Task; onClose: () => void };

/** The details for people who may only look at the list. */
export function TaskInfoSheet({ current: task, onClose }: TaskInfoSheetProps) {
  const me = useMe();
  const { data: lists = [] } = useQuery(listsQuery);
  const members = lists.find(({ id }) => id === task.listId)?.members ?? [];
  const isMine = task.assigneeId === me.id;
  const facts = [
    ['Zuständig', members.find(({ id }) => id === task.assigneeId)?.name],
    ['Termin', task.due && dueText(task.due)],
    ['Wiederholung', task.repeat && repeatText(task.repeat)],
    ['Status', !isMine && statusLabels[task.status]],
    ['Wartet auf', task.after.map(({ title }) => title).join(', ')],
    ['Priorität', task.priority !== 'none' && priorityLabels[task.priority]],
    ['Tags', task.tags.map((tag) => `#${tag}`).join(' ')],
    ['Markiert', task.flagged && 'Ja'],
    ['Notizen', task.notes],
    ['Ort', task.place],
  ].filter((fact): fact is [string, string] => Boolean(fact[1]));

  return (
    <Sheet open title="Details" onClose={onClose}>
      <p className="px-1 text-lg font-semibold wrap-anywhere">{task.title}</p>
      {isMine && <StatusChoice task={task} />}
      {facts.length > 0 && (
        <dl className="divide-y divide-line rounded-card bg-surface">
          {facts.map(([label, value]) => (
            <div key={label} className="px-4 py-3">
              <dt className="text-sm text-secondary">{label}</dt>
              <dd className="wrap-anywhere whitespace-pre-wrap">{value}</dd>
            </div>
          ))}
        </dl>
      )}
      <TaskExtras task={task} />
      <p className="px-1 text-sm text-secondary">
        {isMine
          ? 'Du bist zuständig und darfst den Status ändern, sonst nur ansehen.'
          : 'Du darfst diese Liste nur ansehen.'}
      </p>
    </Sheet>
  );
}

/** Applies at once, because there is nothing else to save here. */
function StatusChoice({ task }: { task: Task }) {
  const { mutate, data, variables, error, isPending } = useMutation({
    mutationFn: (status: Status) => updateTask(task.id, { status }),
  });
  const saved = data?.status ?? task.status;
  return (
    <>
      <Segmented
        legend="Status"
        name="status"
        options={optionsOf(statusLabels)}
        value={isPending ? variables : saved}
        onChange={(status) => mutate(status)}
      />
      {error && <ErrorMessage>{errorText(error)}</ErrorMessage>}
    </>
  );
}
