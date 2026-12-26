import { localDate } from '../../shared/urgency.ts';

/** Noon keeps the calendar date the same in every time zone of the device. */
const atNoon = (date: string) => new Date(`${date}T12:00:00`);

/** The date a number of days later, as "YYYY-MM-DD". */
export function shiftDate(date: string, days: number): string {
  const day = atNoon(date);
  day.setDate(day.getDate() + days);
  return localDate(day);
}

/** A month is written as "YYYY-MM". */
export const monthOf = (date: string) => date.slice(0, 7);

export function shiftMonth(month: string, months: number): string {
  const first = atNoon(`${month}-01`);
  first.setMonth(first.getMonth() + months);
  return monthOf(localDate(first));
}

/** All days of a month, and how many places stay empty before the first. Weeks start on Monday. */
export function daysOf(month: string): { lead: number; days: string[] } {
  const first = atNoon(`${month}-01`);
  const count = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
  return {
    lead: (first.getDay() + 6) % 7,
    days: Array.from({ length: count }, (_, index) => shiftDate(`${month}-01`, index)),
  };
}

const format = (options: Intl.DateTimeFormatOptions) => {
  const formatter = new Intl.DateTimeFormat('de-DE', options);
  return (date: string) => formatter.format(atNoon(date));
};
export const longDate = format({ weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
export const dayAndMonth = format({ weekday: 'long', day: 'numeric', month: 'long' });
const monthAndYear = format({ month: 'long', year: 'numeric' });
export const monthText = (month: string) => monthAndYear(`${month}-01`);
