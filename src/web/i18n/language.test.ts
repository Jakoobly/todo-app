import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it } from 'vitest';
import { languages } from '../../shared/i18n.ts';
import { differences } from '../../shared/testing/texts.ts';
import { changeTexts, entryText } from '../history/historyText.ts';
import { dueText } from '../tasks/dueText.ts';
import { findIcons } from '../tasks/icons.ts';
import { repeatText } from '../tasks/repeatDraft.ts';
import { dateAndTime, weekdayNames } from './dates.ts';
import { de } from './de.ts';
import { en } from './en.ts';
import { setLanguage, t } from './language.ts';

afterEach(() => setLanguage('de'));

describe('the language', () => {
  it('has the same texts and values in every language', () => {
    expect(differences(de, en)).toEqual([]);
  });

  it('is offered by the script that runs before the first paint', () => {
    const [, list = ''] =
      /supported = (\[.*\])/.exec(readFileSync('public/language.js', 'utf8')) ?? [];
    expect(JSON.parse(list.replaceAll("'", '"'))).toEqual([...languages]);
  });

  it('chooses the plural form', () => {
    expect(t('views.searchCount', { count: 1 })).toBe('1 Treffer');
    setLanguage('en');
    expect(t('views.searchCount', { count: 1 })).toBe('1 result');
    expect(t('views.searchCount', { count: 0 })).toBe('0 results');
  });

  it('also changes dates, repetitions and weekdays', () => {
    setLanguage('en');
    const now = new Date('2026-12-31T20:00:00');
    const due = { date: '2026-12-31', time: '22:00', timeZone: 'Europe/Berlin' };
    const end = { date: '2027-01-01', time: '01:00' };
    expect(dueText({ ...due, end }, now, 'Europe/Berlin')).toBe('Today, 22:00 to Tomorrow, 01:00');
    expect(dueText({ ...due, date: '2027-01-15', time: null, end: null }, now)).toBe(
      'Fri, 15 Jan 2027',
    );
    expect(dateAndTime('2026-12-26T12:00:00')).toBe('26 Dec 2026, 12:00');
    expect(weekdayNames()).toEqual(['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']);
    const repeat = { unit: 'week', from: 'due', until: null, times: null } as const;
    expect(repeatText({ ...repeat, every: 2, weekdays: [2, 5] })).toBe('Every 2 weeks (Tue, Fri)');
  });

  it('finds symbols by words of the chosen language', () => {
    expect(findIcons('einkauf')).toContain('shopping-cart');
    setLanguage('en');
    expect(findIcons('groc')).toContain('shopping-cart');
    expect(findIcons('einkauf')).toEqual([]);
  });

  it('writes the history and leaves titles as they were typed', () => {
    setLanguage('en');
    const entry = {
      id: 1,
      kind: 'task.changed',
      actor: 'Mia',
      task: '$t(common.save) {{from}}',
      changes: [{ field: 'status', from: 'open', to: 'waiting' }],
      createdAt: '2026-12-26T12:00:00Z',
    } as const;
    const mutable = { ...entry, changes: [...entry.changes] };
    expect(entryText(mutable)).toBe('Mia changed “$t(common.save) {{from}}”');
    expect(changeTexts(mutable)).toEqual(['Status: Open → Waiting']);
  });
});
