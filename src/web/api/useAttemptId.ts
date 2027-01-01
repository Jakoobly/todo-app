import { useRef } from 'react';

/**
 * The server may have saved something although its answer got lost. Sending the same content again
 * then keeps its id, and the server does not add it twice.
 */
export function useAttemptId() {
  const attempt = useRef<{ content: string; id: string }>(undefined);
  return {
    idFor: (content: string) => {
      if (attempt.current?.content !== content) {
        attempt.current = { content, id: crypto.randomUUID() };
      }
      return attempt.current.id;
    },
    /** From now on the same content is something new. */
    succeed: () => {
      attempt.current = undefined;
    },
  };
}
