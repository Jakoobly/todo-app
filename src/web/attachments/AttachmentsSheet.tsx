import { useMutation, useQuery } from '@tanstack/react-query';
import { Link as LinkIcon, X } from 'lucide-react';
import { useState } from 'react';
import type { Attachments } from '../../shared/attachments.ts';
import type { Task } from '../../shared/tasks.ts';
import { errorText } from '../api/client.ts';
import { t } from '../i18n/language.ts';
import { Button } from '../ui/Button.tsx';
import { ErrorMessage, Loading } from '../ui/Feedback.tsx';
import { ask } from '../ui/Question.tsx';
import { Sheet } from '../ui/Sheet.tsx';
import { LinkSheet } from './LinkSheet.tsx';
import { attachmentsQuery, removeAttachment } from './queries.ts';

type AttachmentsSheetProps = { task: Task; canEdit: boolean; onClose: () => void };

export function AttachmentsSheet({ task, canEdit, onClose }: AttachmentsSheetProps) {
  const { data, error, isPending, refetch } = useQuery(attachmentsQuery(task.id));
  const [addingLink, setAddingLink] = useState(false);

  return (
    <Sheet open title={t('attachments.title')} onClose={onClose}>
      {isPending && <Loading />}
      {error && <ErrorMessage onRetry={() => void refetch()}>{errorText(error)}</ErrorMessage>}
      {data?.links.length === 0 && !canEdit && (
        <p className="px-1 text-secondary">{t('attachments.empty')}</p>
      )}
      {data && data.links.length > 0 && <Links links={data.links} canEdit={canEdit} />}
      {canEdit && (
        <Button className="w-full" onClick={() => setAddingLink(true)}>
          <LinkIcon aria-hidden size={18} /> {t('attachments.addLink')}
        </Button>
      )}
      {addingLink && <LinkSheet taskId={task.id} onClose={() => setAddingLink(false)} />}
    </Sheet>
  );
}

function Links({ links, canEdit }: { links: Attachments['links']; canEdit: boolean }) {
  const { mutate, error, isPending } = useMutation({
    mutationFn: async ({ id, name }: { id: string; name: string }) => {
      const agreed = await ask({
        title: t('attachments.removeLinkTitle'),
        text: t('attachments.removeLinkText', { name }),
        yes: t('common.remove'),
        no: t('common.cancel'),
      });
      if (agreed) await removeAttachment(id);
    },
  });

  return (
    <>
      <ul aria-label={t('attachments.links')} className="rows rounded-card bg-surface shadow-card">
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
                  aria-label={t('attachments.removeLink', { name })}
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
