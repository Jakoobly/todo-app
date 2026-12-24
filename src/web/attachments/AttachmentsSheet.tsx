import { useMutation, useQuery } from '@tanstack/react-query';
import { ImagePlus, Link as LinkIcon, X } from 'lucide-react';
import { useState } from 'react';
import { type Attachments, imageTypes } from '../../shared/attachments.ts';
import type { Task } from '../../shared/tasks.ts';
import { errorText } from '../api/client.ts';
import { Button } from '../ui/Button.tsx';
import { ErrorMessage, Loading } from '../ui/Feedback.tsx';
import { ask } from '../ui/Question.tsx';
import { Sheet } from '../ui/Sheet.tsx';
import { ImageSheet } from './ImageSheet.tsx';
import { LinkSheet } from './LinkSheet.tsx';
import { UnusableImage } from './prepareImage.ts';
import { addImage, attachmentsQuery, removeAttachment } from './queries.ts';

type AttachmentsSheetProps = { task: Task; canEdit: boolean; onClose: () => void };

const reasonOf = (error: unknown) =>
  error instanceof UnusableImage ? error.message : errorText(error);

export function AttachmentsSheet({ task, canEdit, onClose }: AttachmentsSheetProps) {
  const { data, error, isPending, refetch } = useQuery(attachmentsQuery(task.id));
  const [addingLink, setAddingLink] = useState(false);
  const isEmpty = data && data.images.length + data.links.length === 0;

  return (
    <Sheet open title="Bilder und Links" onClose={onClose}>
      {isPending && <Loading />}
      {error && <ErrorMessage onRetry={() => void refetch()}>{errorText(error)}</ErrorMessage>}
      {isEmpty && !canEdit && <p className="px-1 text-secondary">Hier ist noch nichts.</p>}
      {data && data.images.length > 0 && <Images images={data.images} canEdit={canEdit} />}
      {data && data.links.length > 0 && <Links links={data.links} canEdit={canEdit} />}
      {canEdit && (
        <>
          <ImageUpload taskId={task.id} />
          <Button className="w-full" onClick={() => setAddingLink(true)}>
            <LinkIcon aria-hidden size={18} /> Link hinzufügen
          </Button>
        </>
      )}
      {addingLink && <LinkSheet taskId={task.id} onClose={() => setAddingLink(false)} />}
    </Sheet>
  );
}

function ImageUpload({ taskId }: { taskId: string }) {
  const [progress, setProgress] = useState('');
  const { mutate, error, isPending } = useMutation({
    mutationFn: async (files: File[]) => {
      // One after the other, because every photo needs a lot of memory while its preview is made.
      for (const [index, file] of files.entries()) {
        setProgress(`Bild ${index + 1} von ${files.length} wird hochgeladen …`);
        // oxlint-disable-next-line no-await-in-loop -- see above
        await addImage(taskId, file);
      }
    },
  });

  return (
    <>
      <label
        aria-disabled={isPending}
        className="flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-control bg-subtle px-4 font-medium focus-ring aria-disabled:opacity-45"
      >
        <ImagePlus aria-hidden size={18} /> Bilder hinzufügen
        <input
          type="file"
          multiple
          // Without HEIC in this list, iPhones and Macs turn their photos into JPEG by themselves.
          accept={imageTypes.join()}
          disabled={isPending}
          onChange={({ target }) => {
            const files = [...(target.files ?? [])];
            // So that the same file can be chosen again after an error.
            target.value = '';
            if (files.length > 0) mutate(files);
          }}
          className="sr-only"
        />
      </label>
      <output className="block text-center text-sm text-secondary">{isPending && progress}</output>
      {error && <ErrorMessage>{reasonOf(error)}</ErrorMessage>}
    </>
  );
}

function Images({ images, canEdit }: { images: Attachments['images']; canEdit: boolean }) {
  const [open, setOpen] = useState<string>();
  const position = images.findIndex(({ id }) => id === open);

  return (
    <>
      <ul aria-label="Bilder" className="grid grid-cols-3 gap-2">
        {images.map(({ id }, index) => (
          <li key={id}>
            <button
              type="button"
              aria-haspopup="dialog"
              onClick={() => setOpen(id)}
              className="block aspect-square w-full cursor-pointer overflow-hidden rounded-control bg-subtle"
            >
              <img
                src={`/api/attachments/${id}/preview`}
                alt={`Bild ${index + 1}`}
                loading="lazy"
                className="size-full object-cover"
              />
            </button>
          </li>
        ))}
      </ul>
      {open !== undefined && position !== -1 && (
        <ImageSheet
          id={open}
          title={`Bild ${position + 1} von ${images.length}`}
          canEdit={canEdit}
          onClose={() => setOpen(undefined)}
        />
      )}
    </>
  );
}

function Links({ links, canEdit }: { links: Attachments['links']; canEdit: boolean }) {
  const { mutate, error, isPending } = useMutation({
    mutationFn: async ({ id, name }: { id: string; name: string }) => {
      const agreed = await ask({
        title: 'Link entfernen?',
        text: `„${name}“ lässt sich danach nicht wiederherstellen.`,
        yes: 'Entfernen',
        no: 'Abbrechen',
      });
      if (agreed) await removeAttachment(id);
    },
  });

  return (
    <>
      <ul aria-label="Links" className="divide-y divide-line rounded-card bg-surface">
        {links.map(({ id, url, title }) => {
          const { hostname } = new URL(url);
          const name = title || hostname;
          return (
            <li key={id} className="flex items-center">
              <a
                href={url}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-14 min-w-0 flex-1 rounded-card px-4 py-2"
              >
                <span className="block wrap-anywhere underline">{name}</span>
                {/* Always says where the link really leads. */}
                <span className="block truncate text-sm text-secondary">{hostname}</span>
              </a>
              {canEdit && (
                <Button
                  variant="plain"
                  aria-label={`Link „${name}“ entfernen`}
                  disabled={isPending}
                  onClick={() => mutate({ id, name })}
                >
                  <X aria-hidden size={18} />
                </Button>
              )}
            </li>
          );
        })}
      </ul>
      {error && <ErrorMessage>{errorText(error)}</ErrorMessage>}
    </>
  );
}
