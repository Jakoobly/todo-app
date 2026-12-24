import type { Change, HistoryEntry, HistoryKind } from '../../shared/history.ts';
import { roleLabels } from '../lists/sharing.ts';
import { dueText } from '../tasks/dueText.ts';
import { icons } from '../tasks/icons.ts';
import { priorityLabels, statusLabels } from '../tasks/labels.ts';
import { repeatText } from '../tasks/repeatDraft.ts';

const memberIn = (changes: Change[]) => changes.find(({ field }) => field === 'member');

const nameIn = (changes: Change[]) => changes.find(({ field }) => field === 'name');

/** What someone did, to be read after their name. */
const actions: Record<HistoryKind, (entry: HistoryEntry) => string> = {
  'list.created': () => 'hat die Liste angelegt',
  'list.renamed': () => 'hat die Liste umbenannt',
  'list.deleted': () => 'hat die Liste gelöscht',
  'list.restored': () => 'hat die Liste wiederhergestellt',
  'list.ordered': () => 'hat die Reihenfolge geändert',
  'section.created': ({ changes }) => `hat den Abschnitt „${nameIn(changes)?.to}“ angelegt`,
  'section.renamed': () => 'hat einen Abschnitt umbenannt',
  'section.deleted': ({ changes }) => `hat den Abschnitt „${nameIn(changes)?.from}“ gelöscht`,
  'member.added': ({ changes }) => `hat ${memberIn(changes)?.to} hinzugefügt`,
  'member.joined': () => 'ist über den Link beigetreten',
  'member.role': ({ changes }) => `hat die Rechte von ${memberIn(changes)?.to} geändert`,
  'member.left': () => 'hat die Liste verlassen',
  'member.removed': ({ changes }) => `hat ${memberIn(changes)?.from} entfernt`,
  'owner.changed': () => '',
  'link.created': () => 'hat einen Link erstellt',
  'link.revoked': () => 'hat den Link beendet',
  'task.created': ({ task }) => `hat „${task}“ angelegt`,
  'task.changed': ({ task, changes }) =>
    changes.some(({ field }) => field === 'list')
      ? `hat „${task}“ in eine andere Liste verschoben`
      : `hat „${task}“ geändert`,
  'task.deleted': ({ task }) => `hat „${task}“ gelöscht`,
  'task.restored': ({ task }) => `hat „${task}“ wiederhergestellt`,
  'comment.added': ({ task }) => `hat „${task}“ kommentiert`,
  'comment.edited': ({ task }) => `hat einen Kommentar bei „${task}“ bearbeitet`,
  'comment.deleted': ({ task }) => `hat einen Kommentar bei „${task}“ gelöscht`,
  'image.added': ({ task }) => `hat ein Bild an „${task}“ gehängt`,
  'image.removed': ({ task }) => `hat ein Bild von „${task}“ entfernt`,
  'url.added': ({ task, changes }) => `hat den Link „${nameIn(changes)?.to}“ an „${task}“ gehängt`,
  'url.removed': ({ task, changes }) =>
    `hat den Link „${nameIn(changes)?.from}“ von „${task}“ entfernt`,
};

export function entryText(entry: HistoryEntry): string {
  const { kind, actor, changes } = entry;
  // These two also happen without anyone from the list, when a person is removed from the app.
  if (kind === 'owner.changed') return `Die Liste gehört jetzt ${memberIn(changes)?.to}`;
  if (kind === 'member.removed' && !actor) {
    return `${memberIn(changes)?.from} ist nicht mehr in der App`;
  }
  return `${actor ?? 'Ehemaliges Mitglied'} ${actions[kind](entry)}`;
}

const none = 'keine Angabe';
const yesOrNo = (value: boolean) => (value ? 'Ja' : 'Nein');
/** Far away from every date, so that no day is called "Heute". It would be wrong tomorrow. */
const never = new Date(0);

function valuesOf(change: Change): [label: string, from: string, to: string] | undefined {
  switch (change.field) {
    case 'name':
      return ['Name', change.from, change.to];
    case 'title':
      return ['Titel', change.from, change.to];
    case 'notes':
      return ['Notizen', change.from, change.to];
    case 'place':
      return ['Ort', change.from, change.to];
    case 'priority':
      return ['Priorität', priorityLabels[change.from], priorityLabels[change.to]];
    case 'status':
      return ['Status', statusLabels[change.from], statusLabels[change.to]];
    case 'due': {
      const text = (due: typeof change.from) => (due ? dueText(due, never) : '');
      return ['Termin', text(change.from), text(change.to)];
    }
    case 'repeat': {
      const text = (repeat: typeof change.from) => (repeat ? repeatText(repeat) : 'Nie');
      return ['Wiederholung', text(change.from), text(change.to)];
    }
    case 'assignee':
      return ['Zuständig', change.from ?? 'Niemand', change.to ?? 'Niemand'];
    case 'role':
      return [
        'Recht',
        change.from ? roleLabels[change.from] : '',
        change.to ? roleLabels[change.to] : '',
      ];
    case 'after':
      return ['Erst nach', change.from, change.to];
    case 'icon': {
      const text = (icon: typeof change.from) => (icon ? icons[icon].label : '');
      return ['Symbol', text(change.from), text(change.to)];
    }
    case 'flagged':
      return ['Markiert', yesOrNo(change.from), yesOrNo(change.to)];
    case 'tags':
      return ['Tags', change.from, change.to];
    case 'section':
      return ['Abschnitt', change.from, change.to];
    case 'subtasks':
      return ['Untertickets erledigt', String(change.from), String(change.to)];
    case 'goal':
      return ['Ziel', statusLabels[change.from], statusLabels[change.to]];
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
    return [`${label}: ${from || none} → ${to || none}`];
  });
