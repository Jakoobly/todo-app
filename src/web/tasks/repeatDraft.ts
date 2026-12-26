import type { Repeat } from '../../shared/repeat.ts';
import { weekdayNames } from '../i18n/dates.ts';
import { t } from '../i18n/language.ts';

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

/** "Täglich" or "Alle 2 Wochen (Di, Fr)". */
export function repeatText({ unit, every, weekdays }: Repeat): string {
  const names = weekdayNames();
  const days = weekdays.map((day) => names[day - 1]).join(', ');
  const text =
    every === 1 ? t(`repeat.always.${unit}`) : t(`repeat.every.${unit}`, { number: every });
  return text + (days && ` (${days})`);
}
