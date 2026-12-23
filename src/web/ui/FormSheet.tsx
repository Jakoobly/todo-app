import { useMutation } from '@tanstack/react-query';
import { type ReactNode, useId } from 'react';
import { errorText } from '../api/client.ts';
import { ErrorMessage } from './Feedback.tsx';
import { formText } from './form.ts';
import { Sheet } from './Sheet.tsx';

type FormSheetProps = {
  title: string;
  onClose: () => void;
  /** Receives a reader for the fields by name. The sheet closes once it succeeds. */
  save: (text: (name: string) => string) => Promise<unknown>;
  children: ReactNode;
};

/** A sheet with "Abbrechen" and "Sichern". Input stays in place when saving fails. */
export function FormSheet({ title, onClose, save, children }: FormSheetProps) {
  const id = useId();
  const { mutate, error, isPending } = useMutation({ mutationFn: save, onSuccess: onClose });

  return (
    <Sheet open title={title} onClose={onClose} form={{ id, busy: isPending }}>
      <form
        id={id}
        className="space-y-4"
        onSubmit={(event) => {
          event.preventDefault();
          mutate(formText(event.currentTarget));
        }}
      >
        {children}
        {error && <ErrorMessage>{errorText(error)}</ErrorMessage>}
      </form>
    </Sheet>
  );
}
