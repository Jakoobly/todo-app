import { useEffect, useLayoutEffect, useRef, useSyncExternalStore } from 'react';
import { leaveBehind } from './leaveBehind.ts';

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
    <output className="toasts pointer-events-none fixed inset-x-0 bottom-[calc(6rem+env(safe-area-inset-bottom)+var(--dock))] z-20 flex justify-center px-4 md:bottom-6">
      {message && <Bubble key={keyOf(message)} {...message} />}
    </output>
  );
}

let lastKey = 0;
const keys = new WeakMap<Message, number>();

/** The same text again is a new message and appears anew. */
function keyOf(message: Message): number {
  const key = keys.get(message) ?? ++lastKey;
  keys.set(message, key);
  return key;
}

function Bubble({ text, action }: Message) {
  const ref = useRef<HTMLSpanElement>(null);

  useLayoutEffect(() => {
    const bubble = ref.current;
    return () => {
      if (bubble) leaveBehind(bubble, { translate: ['0 0', '0 40%'], opacity: [1, 0] });
    };
  }, []);

  return (
    <span
      ref={ref}
      className="toast pointer-events-auto flex min-h-12 max-w-md items-center gap-2 rounded-sheet bg-primary py-0.5 pr-1 pl-5 text-canvas shadow-dialog"
    >
      <span className="pr-3">{text}</span>
      {action && (
        <button
          type="button"
          onClick={() => {
            action.run();
            set(undefined);
          }}
          className="min-h-11 cursor-pointer rounded-sheet px-4 font-semibold"
        >
          {action.label}
        </button>
      )}
    </span>
  );
}
