import { type ReactNode, useId } from 'react';
import { useModal } from './useModal.ts';

type DialogProps = {
  open: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
  /** Buttons, with the main action last. */
  actions: ReactNode;
};

/** A short question that needs an answer. Details and forms go into a Sheet. */
export function Dialog({ open, title, onClose, children, actions }: DialogProps) {
  const ref = useModal(open);
  const titleId = useId();

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onClose={(event) => open && event.target === event.currentTarget && onClose()}
      className="dialog m-auto w-[min(26rem,calc(100vw-2rem))] rounded-sheet bg-surface p-6 text-primary shadow-dialog backdrop:bg-black/40"
    >
      <h2 id={titleId} className="text-lg font-semibold">
        {title}
      </h2>
      <div className="mt-2 text-secondary">{children}</div>
      <div className="mt-5 flex flex-wrap justify-end gap-2">{actions}</div>
    </dialog>
  );
}
