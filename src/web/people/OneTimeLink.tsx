import { dateAndTime } from '../i18n/dates.ts';
import type { CreatedLink } from '../../shared/people.ts';
import { t } from '../i18n/language.ts';
import { ShareLink } from './ShareLink.tsx';

type OneTimeLinkProps = { link: CreatedLink; purpose: string };

export const OneTimeLink = ({ link, purpose }: OneTimeLinkProps) => (
  <ShareLink
    url={link.url}
    purpose={purpose}
    hint={t('links.oneTimeHint', { date: dateAndTime(link.expiresAt) })}
  />
);
