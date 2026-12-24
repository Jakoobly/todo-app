import type { z } from 'zod';
import type { orderSchema } from '../../shared/lists.ts';
import { Problem } from '../problem.ts';

/** Refuses an order that names anything the person cannot see or that belongs somewhere else. */
export function checkOrder(
  { ids, headings, under }: z.output<typeof orderSchema>,
  known: Set<string>,
  knownHeadings: Set<string>,
) {
  const targets = [...headings, ...Object.values(under).filter((id) => id !== null)];
  if (
    ![...ids, ...Object.keys(under)].every((id) => known.has(id)) ||
    !targets.every((id) => knownHeadings.has(id))
  ) {
    throw new Problem(404, 'Hier hat sich etwas geändert. Bitte öffne das Sortieren noch einmal.');
  }
}
