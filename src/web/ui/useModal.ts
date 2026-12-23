import { useLayoutEffect, useRef } from 'react';

/** Keeps a native dialog element in step with `open`. The browser handles focus and Escape. */
export function useModal(open: boolean) {
  const ref = useRef<HTMLDialogElement>(null);

  useLayoutEffect(() => {
    const dialog = ref.current;
    if (!dialog || !open) return undefined;
    dialog.showModal();
    // Also runs before the dialog leaves the page. Only closing gives the focus back.
    return () => dialog.close();
  }, [open]);

  return ref;
}
