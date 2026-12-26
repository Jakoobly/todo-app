import type { Heading, Order } from '../../shared/lists.ts';

/** One line of the sheet: a heading, or something that belongs to the heading above it. */
export type Line = {
  id: string;
  title: string;
  isHeading: boolean;
  /** How many items it hangs below. It moves along with them and only among its siblings. */
  depth: number;
};
type Item = { id: string; title: string; headingId: string | null; depth?: number };

/** What belongs to no heading comes first. */
export const linesOf = (items: Item[], headings: Heading[]): Line[] =>
  [{ id: null, name: '' }, ...headings].flatMap(({ id, name }) => [
    ...(id === null ? [] : [{ id, title: name, isHeading: true, depth: 0 }]),
    ...items
      .filter(({ headingId }) => headingId === id)
      .map(({ id: itemId, title, depth = 0 }) => ({ id: itemId, title, isHeading: false, depth })),
  ]);

export function orderOf(lines: Line[]) {
  const under: Record<string, string | null> = {};
  let heading: string | null = null;
  for (const { id, isHeading } of lines) {
    if (isHeading) heading = id;
    else under[id] = heading;
  }
  return {
    ids: Object.keys(under),
    headings: lines.filter(({ isHeading }) => isHeading).map(({ id }) => id),
    under,
  } satisfies Order;
}

/** A line takes everything along that ranks below it, up to the next one of its own rank. */
const rankOf = ({ isHeading, depth }: Line) => (isHeading ? -1 : depth);

/** Where the lines end that move together with the one at `start`. */
function endOf(lines: Line[], start: number): number {
  const line = lines[start];
  const next = lines.findIndex(
    (other, index) => index > start && line && rankOf(other) <= rankOf(line),
  );
  return next === -1 ? lines.length : next;
}

/** The line at `start` with everything that moves along. */
export const blockAt = (lines: Line[], start: number): Line[] =>
  lines.slice(start, endOf(lines, start));

/** The lines that would change places with the one at `start`. */
export function neighboursOf(lines: Line[], start: number, step: 1 | -1): Line[] {
  const line = lines[start];
  if (!line) return [];
  const rank = rankOf(line);
  const beside =
    step === 1
      ? endOf(lines, start)
      : lines.findLastIndex((other, index) => index < start && rankOf(other) <= rank);
  const neighbour = lines[beside];
  if (!neighbour) return [];
  if (rankOf(neighbour) === rank) return blockAt(lines, beside);
  // Only what hangs on nothing can cross a heading and so change its part.
  return neighbour.isHeading && rank === 0 ? [neighbour] : [];
}

/**
 * Moves an item by one place, also across a heading and so into another part. Items and headings
 * take everything below them along and change places with all of what is beside them.
 */
export function move(lines: Line[], id: string, step: 1 | -1): Line[] {
  const start = lines.findIndex((line) => line.id === id);
  const neighbours = neighboursOf(lines, start, step);
  if (start === -1 || neighbours.length === 0) return lines;
  const moving = blockAt(lines, start);
  const others = lines.filter((line) => !moving.includes(line));
  const edge = step === 1 ? neighbours.at(-1) : neighbours[0];
  const target = edge ? others.indexOf(edge) + (step === 1 ? 1 : 0) : 0;
  return others.toSpliced(target, 0, ...moving);
}
