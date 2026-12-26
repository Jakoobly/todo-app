import { type ReactNode, useId } from 'react';
import { t } from '../i18n/language.ts';
import { useModal } from './useModal.ts';
import { useSheetDrag } from './useSheetDrag.ts';

type SheetProps = {
  open: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
  /** Mostly text to read. The keyboard can then scroll it even without anything to focus inside. */
  reading?: boolean;
  /** Turns the sheet into a form: "Sichern" submits the form with this id, "Abbrechen" closes. */
  form?: { id: string; busy: boolean };
};

const action = 'min-h-11 cursor-pointer rounded-control px-3 disabled:opacity-45';

/**
 * Holds everything that is only needed now and then, so that pages stay almost empty.
 * Slides up from the bottom on phones, where the finger can pull it down again, and is a centered
 * window on larger screens.
 */
export function Sheet({ open, title, onClose, children, reading, form }: SheetProps) {
  const ref = useModal(open);
  const titleId = useId();
  useSheetDrag(ref, onClose);

  return (
    // oxlint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-noninteractive-element-interactions -- Escape is the keyboard equivalent
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      // React also passes on events of a dialog inside the sheet. When `open` is already false, the
      // owner closed the sheet and may be showing something else by now.
      onClose={(event) => open && event.target === event.currentTarget && onClose()}
      // Leaves the decision to the owner, who may first ask about unsaved input.
      onCancel={(event) => {
        if (event.target !== event.currentTarget) return;
        event.preventDefault();
        onClose();
      }}
      // Only a click on the backdrop has the dialog itself as its target.
      onClick={(event) => event.target === event.currentTarget && onClose()}
      className="sheet mx-auto mt-auto mb-0 max-h-[90dvh] w-full max-w-none overflow-hidden rounded-t-sheet bg-canvas text-primary shadow-dialog backdrop:bg-black/40 md:my-auto md:w-md md:rounded-sheet"
    >
      <div className="flex max-h-[90dvh] flex-col">
        <span
          aria-hidden
          className="mx-auto mt-2 h-1.25 w-9 shrink-0 rounded-full bg-control/45 md:hidden"
        />
        <header className="grid grid-cols-[1fr_auto_1fr] items-center px-2 pt-1 md:pt-2">
          {form && (
            <button type="button" onClick={onClose} className={`${action} justify-self-start`}>
              {t('common.cancel')}
            </button>
          )}
          <h2 id={titleId} className="col-start-2 truncate font-semibold">
            {title}
          </h2>
          {form ? (
            <button
              type="submit"
              form={form.id}
              disabled={form.busy}
              className={`${action} justify-self-end font-semibold`}
            >
              {t('common.sheetSave')}
            </button>
          ) : (
            <button
              type="button"
              onClick={onClose}
              className={`${action} justify-self-end font-semibold`}
            >
              {t('common.close')}
            </button>
          )}
        </header>
        <div
          {...(reading ? { role: 'region', 'aria-labelledby': titleId, tabIndex: 0 } : {})}
          data-sheet-content
          className="space-y-4 overflow-y-auto overscroll-contain px-4 pt-2 pb-[calc(1.5rem+env(safe-area-inset-bottom))]"
        >
          {children}
        </div>
      </div>
    </dialog>
  );
}
