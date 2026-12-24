import { useMutation } from '@tanstack/react-query';
import { type ReactNode, useEffect, useId, useRef, useState } from 'react';
import { errorText } from '../api/client.ts';
import { Button } from './Button.tsx';
import { Dialog } from './Dialog.tsx';
import { ErrorMessage } from './Feedback.tsx';
import { formText } from './form.ts';
import { Sheet } from './Sheet.tsx';

type FormSheetProps = {
  title: string;
  onClose: () => void;
  /** Receives a reader for the fields by name. The sheet closes once it succeeds. */
  save: (text: (name: string) => string) => Promise<unknown>;
  children: ReactNode;
  /** Stands below the form and is not part of it, because it is saved on its own. */
  extras?: ReactNode;
};

const contentOf = (form: HTMLFormElement | null) =>
  form ? JSON.stringify([...new FormData(form).entries()]) : '';

/**
 * A sheet with "Abbrechen" and "Sichern". Input stays in place when saving fails, and closing asks
 * first if something was changed. That only notices fields that have a name.
 */
export function FormSheet({ title, onClose, save, children, extras }: FormSheetProps) {
  const id = useId();
  const form = useRef<HTMLFormElement>(null);
  const initial = useRef('');
  const [asking, setAsking] = useState(false);
  const { mutate, error, isPending } = useMutation({ mutationFn: save, onSuccess: onClose });

  useEffect(() => {
    initial.current = contentOf(form.current);
  }, []);

  const close = () => {
    if (contentOf(form.current) === initial.current) onClose();
    else setAsking(true);
  };

  return (
    <Sheet open title={title} onClose={close} form={{ id, busy: isPending }}>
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
      {extras}
      <Dialog
        open={asking}
        title="Änderungen verwerfen?"
        onClose={() => setAsking(false)}
        actions={
          <>
            <Button onClick={() => setAsking(false)}>Weiter bearbeiten</Button>
            <Button variant="danger" onClick={onClose}>
              Verwerfen
            </Button>
          </>
        }
      >
        Deine Eingaben sind noch nicht gespeichert.
      </Dialog>
    </Sheet>
  );
}
