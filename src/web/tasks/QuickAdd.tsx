import { useMutation } from '@tanstack/react-query';
import { Plus } from 'lucide-react';
import { useContext, useState } from 'react';
import { createPortal } from 'react-dom';
import type { Due } from '../../shared/due.ts';
import { errorText } from '../api/client.ts';
import { useAttemptId } from '../api/useAttemptId.ts';
import { t } from '../i18n/language.ts';
import { DockContext, useIsPhone } from '../layout/dock.ts';
import { ErrorMessage } from '../ui/Feedback.tsx';
import { createTask } from './queries.ts';

type QuickAddProps = {
  listId: string;
  parentId?: string;
  sectionId?: string;
  due?: Due;
  label?: string;
  focused?: boolean;
  /** The field of the whole page. On phones it stays right above the navigation. */
  docked?: boolean;
};

/** One tap, type, Enter. The field stays active for the next task. */
export function QuickAdd({
  label = t('task.new'),
  focused = false,
  docked = false,
  ...task
}: QuickAddProps) {
  // Kept here, so that the text survives when a turned phone moves the field.
  const [text, setText] = useState('');
  const dock = useContext(DockContext);
  const isPhone = useIsPhone();
  const isDocked = docked && isPhone;
  const { idFor, succeed } = useAttemptId();
  const { mutate, error, isPending } = useMutation({
    mutationFn: (title: string) => createTask({ ...task, title, id: idFor(title) }),
    // The text only disappears once the server has it.
    onSuccess: () => {
      succeed();
      setText('');
    },
  });

  const form = (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        const title = text.trim();
        if (title && !isPending) mutate(title);
      }}
      className={`flex min-h-14 items-center gap-3 px-4 field-ring ${isDocked ? 'glass rounded-full shadow-float' : 'rounded-card bg-surface shadow-card'}`}
    >
      <Plus aria-hidden size={22} className="shrink-0 text-secondary" />
      <input
        // oxlint-disable-next-line jsx-a11y/no-autofocus -- only set for a field that was just asked for
        autoFocus={focused}
        value={text}
        onChange={(event) => setText(event.target.value)}
        aria-label={label}
        placeholder={label}
        maxLength={300}
        readOnly={isPending}
        enterKeyHint="done"
        autoComplete="off"
        className="min-h-14 min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-secondary"
      />
    </form>
  );
  const problem = error && (
    <ErrorMessage>{`${errorText(error)} ${t('task.textKept')}`}</ErrorMessage>
  );

  if (!isDocked) {
    return (
      <>
        {form}
        {problem}
      </>
    );
  }
  if (!dock) return null;
  return createPortal(
    <section
      aria-label={t('task.quickAdd')}
      className="pointer-events-auto mx-auto max-w-100 space-y-2 pb-2"
    >
      {problem}
      {form}
    </section>,
    dock,
  );
}
