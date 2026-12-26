import { useLayoutEffect, useRef } from 'react';
import { leaveBehind } from './leaveBehind.ts';
import { isPhone } from './screen.ts';
import { enterStage, leaveStage } from './stage.ts';

function animateExit(dialog: HTMLDialogElement) {
  const isSheet = dialog.classList.contains('sheet');
  // A sheet that was pulled down already let some light through.
  const progress = Number(dialog.style.getPropertyValue('--shown') || 1);
  const frames =
    isSheet && isPhone()
      ? { translate: ['0 0', '0 100%'] }
      : { scale: [1, 0.95], translate: ['0 0', isSheet ? '0 20px' : '0 0'], opacity: [1, 0] };
  leaveBehind(dialog, frames, 0.4 * progress);
}

/** Keeps a native dialog element in step with `open`. The browser handles focus and Escape. */
export function useModal(open: boolean) {
  const ref = useRef<HTMLDialogElement>(null);

  useLayoutEffect(() => {
    const dialog = ref.current;
    if (!dialog || !open) return undefined;
    const isSheet = dialog.classList.contains('sheet');
    const openedAt = performance.now();
    dialog.showModal();
    // React focuses `autoFocus` too early, while the dialog is still hidden. On phones the keyboard
    // would cover the sheet right away, so there it waits for a tap.
    if (!isPhone()) dialog.querySelector<HTMLElement>('[data-autofocus]')?.focus();
    if (isSheet) enterStage();
    // Also runs before the dialog leaves the page. Only closing gives the focus back.
    return () => {
      // In development, React opens everything twice. That is not a dialog somebody closed.
      if (dialog.open && performance.now() - openedAt > 50) animateExit(dialog);
      dialog.close();
      if (isSheet) leaveStage();
    };
  }, [open]);

  return ref;
}
