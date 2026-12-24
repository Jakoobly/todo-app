import { expect, it } from 'vitest';
import type { HistoryEntry } from '../../shared/history.ts';
import { changeTexts, entryText } from './historyText.ts';

const entry = (values: Partial<HistoryEntry>): HistoryEntry => ({
  id: 1,
  kind: 'task.changed',
  actor: 'Alex',
  task: 'Kuchen',
  changes: [],
  createdAt: '2026-12-24T10:00:00.000Z',
  ...values,
});

it('says who did what', () => {
  expect(entryText(entry({}))).toBe('Alex hat „Kuchen“ geändert');
  expect(entryText(entry({ actor: null, kind: 'task.deleted' }))).toBe(
    'Ehemaliges Mitglied hat „Kuchen“ gelöscht',
  );
  const changes = [{ field: 'member' as const, from: 'Bea', to: 'Cleo' }];
  expect(entryText(entry({ kind: 'owner.changed', actor: null, changes }))).toBe(
    'Die Liste gehört jetzt Cleo',
  );
  expect(entryText(entry({ kind: 'member.removed', actor: null, changes }))).toBe(
    'Bea ist nicht mehr in der App',
  );
});

it('names sections once', () => {
  const changes = [{ field: 'name' as const, from: 'Obst', to: '' }];
  const deleted = entry({ kind: 'section.deleted', task: null, changes });
  expect(entryText(deleted)).toBe('Alex hat den Abschnitt „Obst“ gelöscht');
  expect(changeTexts(deleted)).toEqual([]);
});

it('shows the old and the new value, with dates that stay true', () => {
  const now = new Date();
  const today = `${now.getFullYear()}-06-15`;
  const due = { date: today, time: null, timeZone: 'Europe/Berlin', end: null };
  const [date, status, place] = changeTexts(
    entry({
      changes: [
        { field: 'due', from: null, to: due },
        { field: 'status', from: 'open', to: 'done' },
        { field: 'place', from: 'Büro', to: '' },
      ],
    }),
  );
  expect(date).toMatch(new RegExp(`^Termin: keine Angabe → .*15\\. Juni ${now.getFullYear()}$`));
  expect(status).toBe('Status: Offen → Erledigt');
  expect(place).toBe('Ort: Büro → keine Angabe');
});
