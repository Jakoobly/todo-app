/** Where a page belongs in the navigation, from the closest entry to the most general one. */
const homes: Record<string, string[]> = {
  aufgaben: ['/listen'],
  zugewiesen: ['/zugewiesen', '/listen'],
  markiert: ['/markiert', '/listen'],
  papierkorb: ['/listen'],
  suche: ['/suche', '/listen'],
  teilen: ['/listen'],
  erledigt: ['/erledigt', '/listen'],
  einstellungen: ['/einstellungen', '/listen'],
  personen: ['/einstellungen', '/listen'],
};

const partsOf = (path: string) => path.split('/').filter(Boolean);

/** Index of the entry that stands for a page, or -1. The bar on phones has fewer entries. */
export function activeIndex(entries: readonly { to: string }[], path: string): number {
  const [first = ''] = partsOf(path);
  for (const home of homes[first] ?? [`/${first}`]) {
    const index = entries.findIndex(({ to }) => to === home);
    if (index >= 0) return index;
  }
  return -1;
}

const deeper = new Set(['zugewiesen', 'markiert', 'papierkorb', 'erledigt', 'einstellungen']);

/** How far a page is away from the main ones. */
export function depthOf(path: string): number {
  const [first = '', second] = partsOf(path);
  if (first === 'aufgaben' || first === 'personen') return 2;
  return second !== undefined || deeper.has(first) ? 1 : 0;
}

export type Direction = 'forward' | 'back' | 'across';

export function directionOf(from: string, to: string): Direction {
  const change = depthOf(to) - depthOf(from);
  if (change === 0) return 'across';
  return change > 0 ? 'forward' : 'back';
}
