import { useMutation } from '@tanstack/react-query';
import { Ellipsis, Pencil, Trash2 } from 'lucide-react';
import { useState } from 'react';
import type { Heading } from '../../shared/lists.ts';
import { errorText } from '../api/client.ts';
import { Button } from '../ui/Button.tsx';
import { ErrorMessage } from '../ui/Feedback.tsx';
import { Sheet } from '../ui/Sheet.tsx';
import { ListNameSheet } from './ListNameSheet.tsx';

type HeadingMenuProps = {
  heading: Heading;
  /** "Gruppe" or "Abschnitt". */
  kind: string;
  /** Says that nothing inside is lost. */
  hint: string;
  rename: (name: string) => Promise<unknown>;
  remove: () => Promise<unknown>;
};

/** Renames or deletes a heading. What stands below it always stays. */
export function HeadingMenu({ heading, kind, hint, rename, remove }: HeadingMenuProps) {
  const [open, setOpen] = useState<'menu' | 'rename'>();
  const close = () => setOpen(undefined);
  const { mutate, error, isPending } = useMutation({ mutationFn: remove, onSuccess: close });

  return (
    <>
      <Button
        variant="plain"
        aria-label={`${kind} „${heading.name}“ bearbeiten`}
        aria-haspopup="dialog"
        onClick={() => setOpen('menu')}
      >
        <Ellipsis aria-hidden size={20} />
      </Button>
      <Sheet open={open === 'menu'} title={heading.name} onClose={close}>
        <Button className="w-full" onClick={() => setOpen('rename')}>
          <Pencil aria-hidden size={18} /> Umbenennen
        </Button>
        <Button variant="danger" className="w-full" disabled={isPending} onClick={() => mutate()}>
          <Trash2 aria-hidden size={18} /> {kind} löschen
        </Button>
        <p className="px-1 text-center text-sm text-secondary">{hint}</p>
        {error && <ErrorMessage>{errorText(error)}</ErrorMessage>}
      </Sheet>
      {open === 'rename' && (
        <ListNameSheet title="Umbenennen" name={heading.name} save={rename} onClose={close} />
      )}
    </>
  );
}
