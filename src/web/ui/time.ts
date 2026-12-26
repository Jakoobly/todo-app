const twoDigits = (value: number) => String(value).padStart(2, '0');

export const minuteStep = 5;
export const hours = Array.from({ length: 24 }, (_, index) => twoDigits(index));
export const minutes = Array.from({ length: 60 / minuteStep }, (_, index) =>
  twoDigits(index * minuteStep),
);

/** What the wheel points at. Without a time that is the next full hour, only as a suggestion. */
export function wheelPosition(time: string, now: Date): { hour: number; minute: number } {
  if (!time) return { hour: Math.min(23, now.getHours() + 1), minute: 0 };
  const [hour = 0, minute = 0] = time.split(':').map(Number);
  // 10:58 stays on 55, because 60 would belong to the next hour.
  return { hour, minute: Math.min(minutes.length - 1, Math.round(minute / minuteStep)) };
}

export const timeAt = (hour: number, minute: number) => `${hours[hour]}:${minutes[minute]}`;
