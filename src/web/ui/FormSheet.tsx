import { useMutation } from '@tanstack/react-query';
import { createContext, type ReactNode, use, useEffect, useId, useRef, useState } from 'react';
import { errorText } from '../api/client.ts';
import { t } from '../i18n/language.ts';
import { Button } from './Button.tsx';
import { Dialog } from './Dialog.tsx';
import { ErrorMessage } from './Feedback.tsx';
import { formText } from './form.ts';
import { Sheet } from './Sheet.tsx';

type FormSheetProps = {
  title: string;
  onClose: () => void;
  /**
   * Receives a reader for the fields by name. The sheet closes once it succeeds, except when the
   * answer is false because the person changed their mind.
   */
  save: (text: (name: string) => string) => Promise<unknown>;
  children: ReactNode;
  /** Stands below the form and is not part of it, because it is saved on its own. */
  extras?: ReactNode;
};

const LeaveContext = createContext((go: () => void) => go());

/** For links to other pages inside a sheet. A form asks first if something was changed. */
export const useLeave = () => use(LeaveContext);

/** Sorted, because a choice can get another order once it is loaded. That is no change. */
const contentOf = (form: HTMLFormElement | null) =>
  form
    ? JSON.stringify([...new FormData(form)].map((entry) => JSON.stringify(entry)).toSorted())
    : '';

/**
 * A sheet with "Abbrechen" and "Sichern". Input stays in place when saving fails, and closing asks
 * first if something was changed. That only notices fields that have a name.
 */
export function FormSheet({ title, onClose, save, children, extras }: FormSheetProps) {
  const id = useId();
  const form = useRef<HTMLFormElement>(null);
  const initial = useRef('');
  // What happens once the person agrees to lose their input.
  const [next, setNext] = useState<{ go: () => void }>();
  const { mutate, error, isPending } = useMutation({
    mutationFn: save,
    onSuccess: (result) => result !== false && onClose(),
  });

  useEffect(() => {
    initial.current = contentOf(form.current);
  }, []);

  const leave = (go: () => void) => {
    if (contentOf(form.current) === initial.current) go();
    else setNext({ go });
  };
  const stay = () => setNext(undefined);

  return (
    <Sheet open title={title} onClose={() => leave(onClose)} form={{ id, busy: isPending }}>
      <form
        ref={form}
        id={id}
        className="space-y-4"
        onSubmit={(event) => {
          event.preventDefault();
          mutate(formText(event.currentTarget));
        }}
      >
        {error && <ErrorMessage>{errorText(error)}</ErrorMessage>}
        {children}
      </form>
      <LeaveContext value={leave}>{extras}</LeaveContext>
      <Dialog
        open={next !== undefined}
        title={t('form.discardTitle')}
        onClose={stay}
        actions={
          <>
            <Button onClick={stay}>{t('form.keepEditing')}</Button>
            <Button variant="danger" onClick={next?.go}>
              {t('form.discard')}
            </Button>
          </>
        }
      >
        {t('form.discardText')}
      </Dialog>
    </Sheet>
  );
}
