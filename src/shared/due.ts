import { z } from 'zod';

export const timeZoneSchema = z.string().refine(
  (value) => {
    try {
      // Rejects unknown names; fixed offsets like "+02:00" would ignore daylight saving time.
      const { timeZone } = new Intl.DateTimeFormat('en', { timeZone: value }).resolvedOptions();
      return !/^[+-]/.test(timeZone);
    } catch {
      return false;
    }
  },
  { error: 'Unbekannte Zeitzone' },
);

/** Years up to 9998, so that the instant in any time zone still has four digits in its year. */
export const calendarDateSchema = z.iso.date().refine((date) => date < '9999');

/**
 * A due date is what the person sees on the wall clock, not a UTC instant.
 * That way "18:00" stays 18:00 when daylight saving time changes.
 */
export const dueSchema = z.object({
  date: calendarDateSchema,
  time: z.iso.time({ precision: -1 }).nullable(),
  timeZone: timeZoneSchema,
  /** Only for periods. The server checks that it lies after the beginning. */
  end: z
    .object({ date: calendarDateSchema, time: z.iso.time({ precision: -1 }) })
    .nullable()
    .default(null),
});

export type Due = z.infer<typeof dueSchema>;
