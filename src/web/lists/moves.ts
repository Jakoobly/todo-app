import type { Heading, Order } from '../../shared/lists.ts';

/** One line of the sheet: a heading, or something that belongs to the heading above it. */
export type Line = { id: string; title: string; isHeading: boolean };
type Item = { id: string; title: string; headingId: string | null };

/** What belongs to no heading comes first. */
export const linesOf = (items: Item[], headings: Heading[]): Line[] =>
  [{ id: null, name: '' }, ...headings].flatMap(({ id, name }) => [
    ...(id === null ? [] : [{ id, title: name, isHeading: true }]),
    ...items
      .filter(({ headingId }) => headingId === id)
      .map((item) => ({ id: item.id, title: item.title, isHeading: false })),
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

/** Where the lines end that move together with the one at `start`. */
function endOf(lines: Line[], start: number): number {
  if (!lines[start]?.isHeading) return start + 1;
  const next = lines.findIndex(({ isHeading }, index) => isHeading && index > start);
  return next === -1 ? lines.length : next;
}

/** The lines that would change places with the one at `start`. */
export function neighboursOf(lines: Line[], start: number, step: 1 | -1): Line[] {
  const isHeading = lines[start]?.isHeading;
  if (step === 1) {
    const end = endOf(lines, start);
    return lines.slice(end, isHeading ? endOf(lines, end) : end + 1);
  }
  if (!isHeading) return lines.slice(Math.max(start - 1, 0), start);
  const before = lines.findLastIndex((line, index) => line.isHeading && index < start);
  return before === -1 ? [] : lines.slice(before, start);
}

/**
 * Moves an item by one line, also across a heading and so into another part. A heading takes
 * everything below it along and changes places with the whole part beside it.
 */
export function move(lines: Line[], id: string, step: 1 | -1): Line[] {
  const start = lines.findIndex((line) => line.id === id);
  const neighbours = neighboursOf(lines, start, step);
  if (start === -1 || neighbours.length === 0) return lines;
  const moving = lines.slice(start, endOf(lines, start));
  const others = lines.filter((line) => !moving.includes(line));
  const edge = step === 1 ? neighbours.at(-1) : neighbours[0];
  const target = edge ? others.indexOf(edge) + (step === 1 ? 1 : 0) : 0;
  return others.toSpliced(target, 0, ...moving);
}
