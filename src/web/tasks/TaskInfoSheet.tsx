import { useMutation, useQuery } from '@tanstack/react-query';
import type { Status, Task } from '../../shared/tasks.ts';
import { errorText } from '../api/client.ts';
import { useMe } from '../auth/me.ts';
import { t } from '../i18n/language.ts';
import { listsQuery } from '../lists/queries.ts';
import { ErrorMessage } from '../ui/Feedback.tsx';
import { Segmented } from '../ui/Segmented.tsx';
import { Sheet } from '../ui/Sheet.tsx';
import { dueText } from './dueText.ts';
import { priorityLabel, statusLabel, statusOptions } from './labels.ts';
import { TaskExtras } from './TaskExtras.tsx';
import { updateTask } from './queries.ts';
import { repeatText } from './repeatDraft.ts';

type TaskInfoSheetProps = { current: Task; onClose: () => void };

/** The details for people who may only look at the list. */
export function TaskInfoSheet({ current: task, onClose }: TaskInfoSheetProps) {
  const me = useMe();
  const { data: lists = [] } = useQuery(listsQuery);
  const list = lists.find(({ id }) => id === task.listId);
  const members = list?.members ?? [];
  const isMine = task.assigneeId === me.id;
  const facts = [
    [t('task.assignee'), members.find(({ id }) => id === task.assigneeId)?.name],
    [t('task.due'), task.due && dueText(task.due)],
    [t('repeat.title'), task.repeat && repeatText(task.repeat)],
    [t('task.status'), !isMine && statusLabel(task.status)],
    [t('task.waitsFor'), task.after.map(({ title }) => title).join(', ')],
    [t('task.priority'), task.priority !== 'none' && priorityLabel(task.priority)],
    [t('task.tags'), task.tags.map((tag) => `#${tag}`).join(' ')],
    [t('nav.flagged'), task.flagged && t('common.yes')],
    [t('task.list'), list?.name],
    [t('task.notes'), task.notes],
    [t('task.place'), task.place],
  ].filter((fact): fact is [string, string] => Boolean(fact[1]));

  return (
    <Sheet open title={t('task.details')} onClose={onClose}>
      <p className="px-1 text-lg font-semibold wrap-anywhere">{task.title}</p>
      {isMine && <StatusChoice task={task} />}
      {facts.length > 0 && (
        <dl className="rows rounded-card bg-surface shadow-card">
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
        {isMine ? t('task.viewOnlyAssigned') : t('task.viewOnly')}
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
        legend={t('task.status')}
        name="status"
        options={statusOptions()}
        value={isPending ? variables : saved}
        onChange={(status) => mutate(status)}
      />
      {error && <ErrorMessage>{errorText(error)}</ErrorMessage>}
    </>
  );
}
