import type { Repeat } from '../../shared/repeat.ts';

export const weekdayNames = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];

/** A repetition as form fields. An empty unit means that the task does not repeat. */
export type RepeatDraft = {
  unit: Repeat['unit'] | '';
  every: string;
  weekdays: number[];
  from: Repeat['from'];
  ends: 'never' | 'until' | 'times';
  until: string;
  times: string;
};

export const repeatDraftOf = (repeat: Repeat | null): RepeatDraft => ({
  unit: repeat?.unit ?? '',
  every: String(repeat?.every ?? 1),
  weekdays: repeat?.weekdays ?? [],
  from: repeat?.from ?? 'due',
  ends: repeat?.until ? 'until' : repeat?.times ? 'times' : 'never',
  until: repeat?.until ?? '',
  times: String(repeat?.times ?? 5),
});

export function repeatOf(draft: RepeatDraft): Repeat | null {
  const { unit, every, weekdays, from, ends, until, times } = draft;
  if (!unit) return null;
  return {
    unit,
    every: Number(every),
    weekdays: unit === 'week' ? weekdays.toSorted((a, b) => a - b) : [],
    from,
    until: ends === 'until' && until ? until : null,
    times: ends === 'times' ? Number(times) : null,
  };
}

const texts = {
  day: ['Täglich', 'Tage'],
  week: ['Wöchentlich', 'Wochen'],
  month: ['Monatlich', 'Monate'],
  year: ['Jährlich', 'Jahre'],
};

/** "Täglich" or "Alle 2 Wochen (Di, Fr)". */
export function repeatText({ unit, every, weekdays }: Repeat): string {
  const [always, plural] = texts[unit];
  const days = weekdays.map((day) => weekdayNames[day - 1]).join(', ');
  return (every === 1 ? always : `Alle ${every} ${plural}`) + (days && ` (${days})`);
}
