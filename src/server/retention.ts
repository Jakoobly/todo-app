/** The trash, removed people and old links are all kept for this long. */
export const keptUntil = (now: Date) => new Date(now.getTime() - 30 * 24 * 60 * 60_000);
