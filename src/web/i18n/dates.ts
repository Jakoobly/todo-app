import { currentLocale } from './language.ts';

type Options = Intl.DateTimeFormatOptions;

export const formatDate = (date: Date, options: Options): string =>
  new Intl.DateTimeFormat(currentLocale(), options).format(date);

/** For moments that the server delivers. */
export const dateAndTime = (iso: string): string =>
  formatDate(new Date(iso), { dateStyle: 'medium', timeStyle: 'short' });

export const dayOfMonth = (date: Date): string =>
  formatDate(date, { day: 'numeric', month: 'long' });

/** Short names, from Monday to Sunday. */
export const weekdayNames = (): string[] =>
  // 1 January 2024 was a Monday.
  Array.from({ length: 7 }, (_, index) =>
    formatDate(new Date(2024, 0, 1 + index), { weekday: 'short' }),
  );
