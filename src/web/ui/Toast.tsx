import { useEffect, useSyncExternalStore } from 'react';

type Message = { text: string; action?: { label: string; run: () => void } };

const visibleFor = 8000;

let current: Message | undefined;
const listeners = new Set<() => void>();

function set(message: Message | undefined) {
  current = message;
  for (const listener of listeners) listener();
}

/** Shows a short message at the bottom of the screen. A new one replaces the last. */
export const showToast = (message: Message) => set(message);

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

export function Toast() {
  const message = useSyncExternalStore(subscribe, () => current);

  useEffect(() => {
    if (!message) return undefined;
    const timer = setTimeout(() => set(undefined), visibleFor);
    return () => clearTimeout(timer);
  }, [message]);

  return (
    <output className="pointer-events-none fixed inset-x-0 bottom-[calc(4.5rem+env(safe-area-inset-bottom))] z-20 flex justify-center px-4 md:bottom-6">
      {message && (
        <span className="pointer-events-auto flex min-h-12 max-w-md items-center gap-2 rounded-control bg-primary py-0.5 pr-1 pl-4 text-canvas shadow-dialog">
          <span className="pr-3">{message.text}</span>
          {message.action && (
            <button
              type="button"
              onClick={() => {
                message.action?.run();
                set(undefined);
              }}
              className="min-h-11 cursor-pointer rounded-control px-3 font-semibold"
            >
              {message.action.label}
            </button>
          )}
        </span>
      )}
    </output>
  );
}
