import type { Task } from '../../shared/tasks.ts';
import { Sheet } from '../ui/Sheet.tsx';
import { dueText } from './dueText.ts';
import { priorityLabels, statusLabels } from './labels.ts';
import { repeatText } from './repeatDraft.ts';

type TaskInfoSheetProps = { task: Task; onClose: () => void };

/** The details for people who may only look at the list. */
export function TaskInfoSheet({ task, onClose }: TaskInfoSheetProps) {
  const facts = [
    ['Termin', task.due && dueText(task.due)],
    ['Wiederholung', task.repeat && repeatText(task.repeat)],
    ['Status', statusLabels[task.status]],
    ['Priorität', task.priority !== 'none' && priorityLabels[task.priority]],
    ['Notizen', task.notes],
    ['Ort', task.place],
  ].filter((fact): fact is [string, string] => Boolean(fact[1]));

  return (
    <Sheet open title="Details" onClose={onClose}>
      <p className="px-1 text-lg font-semibold wrap-anywhere">{task.title}</p>
      <dl className="divide-y divide-line rounded-card bg-surface">
        {facts.map(([label, value]) => (
          <div key={label} className="px-4 py-3">
            <dt className="text-sm text-secondary">{label}</dt>
            <dd className="wrap-anywhere whitespace-pre-wrap">{value}</dd>
          </div>
        ))}
      </dl>
      <p className="px-1 text-sm text-secondary">Du darfst diese Liste nur ansehen.</p>
    </Sheet>
  );
}
