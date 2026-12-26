import { useMutation, useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { errorText } from '../api/client.ts';
import { t } from '../i18n/language.ts';
import { Page } from '../layout/Page.tsx';
import { Button } from '../ui/Button.tsx';
import { ErrorMessage, Loading } from '../ui/Feedback.tsx';
import { joinByLink, previewShareLink } from './sharing.ts';

/** Opens a link to a shared list. The token stands after "#" and is only sent in a body. */
export function JoinPage() {
  const navigate = useNavigate();
  const [token] = useState(() => window.location.hash.slice(1));
  const { data, error, isPending } = useQuery({
    queryKey: ['share-preview', token],
    queryFn: () => previewShareLink(token),
    gcTime: 0,
  });
  const join = useMutation({
    mutationFn: () => joinByLink(token),
    onSuccess: ({ listId }) => navigate(`/listen/${listId}`, { replace: true }),
  });

  return (
    <Page title={t('sharing.sharedList')}>
      {isPending && <Loading />}
      {error && <ErrorMessage>{errorText(error)}</ErrorMessage>}
      {data && (
        <div className="space-y-4 rounded-card bg-surface shadow-card p-4">
          <div>
            <p className="text-lg font-semibold wrap-anywhere">{data.name}</p>
            <p className="text-secondary">
              {data.joined
                ? t('sharing.alreadyIn')
                : t(`sharing.joinText.${data.role}`, { name: data.ownerName })}
            </p>
          </div>
          {data.joined ? (
            <Link
              to={`/listen/${data.listId}`}
              replace
              className="inline-flex min-h-11 items-center underline"
            >
              {t('sharing.toList')}
            </Link>
          ) : (
            <Button
              variant="primary"
              className="w-full"
              disabled={join.isPending}
              onClick={() => join.mutate()}
            >
              {t('sharing.join')}
            </Button>
          )}
          {join.error && <ErrorMessage>{errorText(join.error)}</ErrorMessage>}
        </div>
      )}
    </Page>
  );
}
