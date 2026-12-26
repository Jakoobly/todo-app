import { useMutation } from '@tanstack/react-query';
import { ArrowUpDown, Ellipsis, Pencil, Trash2 } from 'lucide-react';
import { useState } from 'react';
import type { Heading } from '../../shared/lists.ts';
import { errorText } from '../api/client.ts';
import { t } from '../i18n/language.ts';
import { Button } from '../ui/Button.tsx';
import { ErrorMessage } from '../ui/Feedback.tsx';
import { Sheet } from '../ui/Sheet.tsx';
import { ListNameSheet } from './ListNameSheet.tsx';

type HeadingMenuProps = {
  heading: Heading;
  kind: 'group' | 'section';
  rename: (name: string) => Promise<unknown>;
  remove: () => Promise<unknown>;
  /** Opens the order of the headings, if there are several. */
  sort?: (() => void) | undefined;
};

/** Renames or deletes a heading. What stands below it always stays. */
export function HeadingMenu({ heading, kind, rename, remove, sort }: HeadingMenuProps) {
  const [open, setOpen] = useState<'menu' | 'rename'>();
  const close = () => setOpen(undefined);
  const { mutate, error, isPending } = useMutation({ mutationFn: remove, onSuccess: close });

  return (
    <>
      <Button
        variant="plain"
        aria-label={t(`lists.${kind}.edit`, { name: heading.name })}
        aria-haspopup="dialog"
        onClick={() => setOpen('menu')}
      >
        <Ellipsis aria-hidden size={20} />
      </Button>
      <Sheet open={open === 'menu'} title={heading.name} onClose={close}>
        <Button className="w-full" onClick={() => setOpen('rename')}>
          <Pencil aria-hidden size={18} /> {t('common.rename')}
        </Button>
        {sort && (
          <Button
            className="w-full"
            onClick={() => {
              close();
              sort();
            }}
          >
            <ArrowUpDown aria-hidden size={18} /> {t('lists.sortSections')}
          </Button>
        )}
        <Button variant="danger" className="w-full" disabled={isPending} onClick={() => mutate()}>
          <Trash2 aria-hidden size={18} /> {t(`lists.${kind}.delete`)}
        </Button>
        <p className="px-1 text-center text-sm text-secondary">{t(`lists.${kind}.hint`)}</p>
        {error && <ErrorMessage>{errorText(error)}</ErrorMessage>}
      </Sheet>
      {open === 'rename' && (
        <ListNameSheet
          title={t('common.rename')}
          name={heading.name}
          save={rename}
          onClose={close}
        />
      )}
    </>
  );
}
