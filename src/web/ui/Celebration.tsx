import { useEffect, useSyncExternalStore } from 'react';
import { t } from '../i18n/language.ts';
import { CheckMark } from './CheckMark.tsx';

const visibleFor = 2200;

let current: { title: string } | undefined;
const listeners = new Set<() => void>();

function set(next: typeof current) {
  current = next;
  for (const listener of listeners) listener();
}

/** A quiet moment for a goal that is reached. It blocks nothing and leaves on its own. */
export const celebrate = (title: string) => set({ title });

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

/** Shows what was announced with `celebrate`. Belongs into the layout once. */
export function Celebration() {
  const reached = useSyncExternalStore(subscribe, () => current);

  useEffect(() => {
    if (!reached) return undefined;
    const timer = setTimeout(() => set(undefined), visibleFor);
    return () => clearTimeout(timer);
  }, [reached]);

  return (
    <output className="pointer-events-none fixed inset-0 z-30 grid place-items-center p-4">
      {reached && (
        <span
          key={reached.title}
          className="celebration flex w-[min(22rem,100%)] flex-col items-center rounded-sheet bg-surface p-8 text-center shadow-dialog"
        >
          <CheckMark drawn className="size-20" />
          <span className="mt-4 text-lg font-semibold tracking-tight wrap-anywhere">
            {reached.title}
          </span>
          <span className="text-secondary">{t('goal.reached')}</span>
        </span>
      )}
    </output>
  );
}
