import { z } from 'zod';

export const repeatUnitSchema = z.enum(['day', 'week', 'month', 'year']);

export const repeatSchema = z
  .object({
    unit: repeatUnitSchema,
    /** "Alle X", for example every second week. */
    every: z.int().min(1).max(99),
    /** 1 is Monday, 7 is Sunday. Only for weeks; empty means the weekday of the date. */
    weekdays: z
      .array(z.int().min(1).max(7))
      .max(7)
      .transform((days) => [...new Set(days)].toSorted((a, b) => a - b)),
    /** Counts from the planned date, or from the day on which the task is checked off. */
    from: z.enum(['due', 'completion']),
    /** Last possible date. */
    until: z.iso.date().nullable(),
    /** How often the task still comes up, including this time. */
    times: z.int().min(1).max(999).nullable(),
  })
  .refine(({ until, times }) => until === null || times === null)
  .refine(({ unit, weekdays }) => unit === 'week' || weekdays.length === 0);

export type Repeat = z.output<typeof repeatSchema>;
