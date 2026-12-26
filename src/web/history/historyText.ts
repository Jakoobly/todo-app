import type { Change, HistoryEntry, HistoryKind } from '../../shared/history.ts';
import { t } from '../i18n/language.ts';
import { roleLabel } from '../lists/sharing.ts';
import { dueText } from '../tasks/dueText.ts';
import { iconLabel } from '../tasks/icons.ts';
import { priorityLabel, statusLabel } from '../tasks/labels.ts';
import { repeatText } from '../tasks/repeatDraft.ts';

/** What someone did, to be read after their name. */
function actionOf({ kind, task, changes }: HistoryEntry): string {
  const isMove = kind === 'task.changed' && changes.some(({ field }) => field === 'list');
  // Sentences name the person or the thing that the entry is about.
  const named = changes.find(({ field }) => field === 'member' || field === 'name');
  return t(isMove ? 'history.task.moved' : `history.${kind}`, {
    task: task ?? '',
    from: String(named?.from ?? ''),
    to: String(named?.to ?? ''),
  });
}

export function entryText(entry: HistoryEntry): string {
  const { kind, actor, changes } = entry;
  // These two also happen without anyone from the list, when a person is removed from the app.
  if (kind === 'owner.changed') return actionOf(entry);
  if (kind === 'member.removed' && !actor) {
    const member = changes.find(({ field }) => field === 'member');
    return t('history.personGone', { name: String(member?.from ?? '') });
  }
  return t('history.entry', {
    name: actor ?? t('common.formerMember'),
    action: actionOf(entry),
  });
}

const yesOrNo = (value: boolean) => (value ? t('common.yes') : t('common.no'));
/** Far away from every date, so that no day is called "Heute". It would be wrong tomorrow. */
const never = new Date(0);

function valuesOf(change: Change): [label: string, from: string, to: string] | undefined {
  switch (change.field) {
    case 'name':
      return [t('common.name'), change.from, change.to];
    case 'title':
      return [t('task.title'), change.from, change.to];
    case 'notes':
      return [t('task.notes'), change.from, change.to];
    case 'place':
      return [t('task.place'), change.from, change.to];
    case 'priority':
      return [t('task.priority'), priorityLabel(change.from), priorityLabel(change.to)];
    case 'status':
      return [t('task.status'), statusLabel(change.from), statusLabel(change.to)];
    case 'due': {
      const text = (due: typeof change.from) => (due ? dueText(due, never) : '');
      return [t('task.due'), text(change.from), text(change.to)];
    }
    case 'repeat': {
      const text = (repeat: typeof change.from) =>
        repeat ? repeatText(repeat) : t('repeat.never');
      return [t('repeat.title'), text(change.from), text(change.to)];
    }
    case 'assignee':
      return [
        t('task.assignee'),
        change.from ?? t('common.nobody'),
        change.to ?? t('common.nobody'),
      ];
    case 'role':
      return [
        t('history.right'),
        change.from ? roleLabel(change.from) : '',
        change.to ? roleLabel(change.to) : '',
      ];
    case 'after':
      return [t('task.after'), change.from, change.to];
    case 'icon': {
      const text = (icon: typeof change.from) => (icon ? iconLabel(icon) : '');
      return [t('task.icon'), text(change.from), text(change.to)];
    }
    case 'flagged':
      return [t('nav.flagged'), yesOrNo(change.from), yesOrNo(change.to)];
    case 'tags':
      return [t('task.tags'), change.from, change.to];
    case 'section':
      return [t('task.section'), change.from, change.to];
    case 'subtasks':
      return [t('history.subtasksDone'), String(change.from), String(change.to)];
    case 'goal':
      return [t('goal.goal'), statusLabel(change.from), statusLabel(change.to)];
    case 'member':
    case 'list':
      // Already part of the sentence.
      return undefined;
  }
}

/** Here the sentence already contains the name. */
const isNamed = new Set<HistoryKind>([
  'section.created',
  'section.deleted',
  'url.added',
  'url.removed',
]);

/** One line per changed field, for example "Ort: Büro → Zuhause". */
export const changeTexts = ({ kind, changes }: HistoryEntry): string[] =>
  changes.flatMap((change) => {
    const values = valuesOf(change);
    if (!values || isNamed.has(kind)) return [];
    const [label, from, to] = values;
    // A right that was given for the first time has no old value.
    if (change.field === 'role' && !from) return [`${label}: ${to}`];
    return [`${label}: ${from || t('history.noValue')} → ${to || t('history.noValue')}`];
  });
