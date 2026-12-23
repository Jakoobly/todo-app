/** Counts events per key within a sliding window. Kept in memory, because one process serves all. */
export function createRateLimiter({ max, windowMs }: { max: number; windowMs: number }) {
  const events = new Map<string, number[]>();

  function recent(key: string): number[] {
    const now = Date.now();
    const times = (events.get(key) ?? []).filter((time) => now - time < windowMs);
    if (times.length === 0) events.delete(key);
    else events.set(key, times);
    return times;
  }

  return {
    isBlocked: (key: string) => recent(key).length >= max,
    record(key: string) {
      events.set(key, [...recent(key), Date.now()]);
      if (events.size > 10_000) for (const known of events.keys()) recent(known);
    },
    reset: (key: string) => events.delete(key),
  };
}
