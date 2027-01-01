import { useMutation, useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { dateAndTime } from '../i18n/dates.ts';
import type { Comment } from '../../shared/comments.ts';
import type { Task } from '../../shared/tasks.ts';
import { errorText } from '../api/client.ts';
import { useAttemptId } from '../api/useAttemptId.ts';
import { useMe } from '../auth/me.ts';
import { t } from '../i18n/language.ts';
import { Button } from '../ui/Button.tsx';
import { Dialog } from '../ui/Dialog.tsx';
import { ErrorMessage, Loading } from '../ui/Feedback.tsx';
import { TextArea } from '../ui/fields.tsx';
import { LinkedText } from '../ui/LinkedText.tsx';
import { Sheet } from '../ui/Sheet.tsx';
import { addComment, commentsQuery, deleteComment, editComment } from './queries.ts';

/** Text that was not sent yet, by person and task. It survives closing the sheet by accident. */
const unsent = new Map<string, string>();

type CommentsSheetProps = { task: Task; canWrite: boolean; onClose: () => void };

export function CommentsSheet({ task, canWrite, onClose }: CommentsSheetProps) {
  const { data: comments, error, isPending, refetch } = useQuery(commentsQuery(task.id));

  return (
    <Sheet open reading={!canWrite} title={t('comments.title')} onClose={onClose}>
      {isPending && <Loading />}
      {error && <ErrorMessage onRetry={() => void refetch()}>{errorText(error)}</ErrorMessage>}
      {comments?.length === 0 && (
        <p className="py-4 text-center text-secondary">{t('comments.empty')}</p>
      )}
      {comments && comments.length > 0 && (
        <ul className="rows rounded-card bg-surface shadow-card">
          {comments.map((comment) => (
            <CommentRow key={comment.id} comment={comment} taskId={task.id} canWrite={canWrite} />
          ))}
        </ul>
      )}
      {canWrite && <CommentForm taskId={task.id} />}
    </Sheet>
  );
}

function CommentForm({ taskId }: { taskId: string }) {
  const key = `${useMe().id} ${taskId}`;
  const [text, setText] = useState(() => unsent.get(key) ?? '');
  const { idFor, succeed } = useAttemptId();
  const change = (value: string) => {
    unsent.set(key, value);
    setText(value);
  };
  const { mutate, error, isPending } = useMutation({
    mutationFn: () => addComment(taskId, { id: idFor(text), text }),
    onSuccess: () => {
      succeed();
      change('');
    },
  });

  return (
    <form
      className="space-y-3"
      onSubmit={(event) => {
        event.preventDefault();
        mutate();
      }}
    >
      <TextArea
        label={t('comments.new')}
        rows={2}
        value={text}
        onChange={(event) => change(event.target.value)}
        readOnly={isPending}
        maxLength={2000}
        required
      />
      {error && <ErrorMessage>{errorText(error)}</ErrorMessage>}
      <Button
        type="submit"
        variant="primary"
        className="w-full"
        disabled={isPending || !text.trim()}
      >
        {t('comments.send')}
      </Button>
    </form>
  );
}

type CommentRowProps = { comment: Comment; taskId: string; canWrite: boolean };

function CommentRow({ comment, taskId, canWrite }: CommentRowProps) {
  const me = useMe();
  const [mode, setMode] = useState<'edit' | 'delete'>();
  const [text, setText] = useState(comment.text);
  const close = () => setMode(undefined);
  const save = useMutation({
    mutationFn: () => editComment(taskId, comment.id, text),
    onSuccess: close,
  });
  const remove = useMutation({
    mutationFn: () => deleteComment(taskId, comment.id),
    onError: close,
  });
  const error = save.error ?? remove.error;

  return (
    <li className="px-4 py-3">
      <p className="flex flex-wrap gap-x-2 text-sm text-secondary">
        <span className="font-medium text-primary">
          {comment.author?.name ?? t('common.formerMember')}
        </span>
        <time dateTime={comment.createdAt}>{dateAndTime(comment.createdAt)}</time>
        {comment.edited && <span>{t('comments.edited')}</span>}
      </p>
      {mode === 'edit' ? (
        <form
          className="mt-2 space-y-2"
          onSubmit={(event) => {
            event.preventDefault();
            save.mutate();
          }}
        >
          <TextArea
            label={t('comments.edit')}
            rows={2}
            value={text}
            onChange={(event) => setText(event.target.value)}
            maxLength={2000}
            required
          />
          <div className="flex justify-end gap-2">
            <Button variant="plain" onClick={close}>
              {t('common.cancel')}
            </Button>
            <Button type="submit" disabled={save.isPending || !text.trim()}>
              {t('common.save')}
            </Button>
          </div>
        </form>
      ) : (
        <p className="mt-0.5 wrap-anywhere whitespace-pre-wrap">
          <LinkedText text={comment.text} />
        </p>
      )}
      {canWrite && comment.author?.id === me.id && mode !== 'edit' && (
        <div className="-mb-2 -ml-3 flex">
          <Button
            variant="plain"
            className="text-sm"
            onClick={() => {
              setText(comment.text);
              setMode('edit');
            }}
          >
            {t('common.edit')}
          </Button>
          <Button variant="plain" className="text-sm" onClick={() => setMode('delete')}>
            {t('common.delete')}
          </Button>
        </div>
      )}
      {error && <ErrorMessage>{errorText(error)}</ErrorMessage>}
      <Dialog
        open={mode === 'delete'}
        title={t('comments.deleteTitle')}
        onClose={close}
        actions={
          <>
            <Button onClick={close}>{t('common.cancel')}</Button>
            <Button variant="danger" disabled={remove.isPending} onClick={() => remove.mutate()}>
              {t('common.delete')}
            </Button>
          </>
        }
      >
        {t('comments.deleteText')}
      </Dialog>
    </li>
  );
}
