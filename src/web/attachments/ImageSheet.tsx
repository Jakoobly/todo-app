import { useMutation } from '@tanstack/react-query';
import { Trash2 } from 'lucide-react';
import { errorText } from '../api/client.ts';
import { Button } from '../ui/Button.tsx';
import { ErrorMessage } from '../ui/Feedback.tsx';
import { ask } from '../ui/Question.tsx';
import { Sheet } from '../ui/Sheet.tsx';
import { removeAttachment } from './queries.ts';

type ImageSheetProps = { id: string; title: string; canEdit: boolean; onClose: () => void };

/** One picture in full. */
export function ImageSheet({ id, title, canEdit, onClose }: ImageSheetProps) {
  const { mutate, error, isPending } = useMutation({
    mutationFn: async () => {
      const agreed = await ask({
        title: 'Bild entfernen?',
        text: 'Es lässt sich danach nicht wiederherstellen.',
        yes: 'Entfernen',
        no: 'Abbrechen',
      });
      if (!agreed) return;
      await removeAttachment(id);
      onClose();
    },
  });

  return (
    <Sheet open title={title} onClose={onClose}>
      <img
        src={`/api/attachments/${id}/image`}
        alt={title}
        className="mx-auto max-h-[65dvh] max-w-full rounded-control object-contain"
      />
      {canEdit && (
        <Button variant="danger" className="w-full" disabled={isPending} onClick={() => mutate()}>
          <Trash2 aria-hidden size={18} /> Bild entfernen
        </Button>
      )}
      {error && <ErrorMessage>{errorText(error)}</ErrorMessage>}
    </Sheet>
  );
}
