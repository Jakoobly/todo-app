import type { CreatedLink } from '../../shared/people.ts';
import { ShareLink } from './ShareLink.tsx';

const dateFormat = new Intl.DateTimeFormat('de-DE', { dateStyle: 'medium', timeStyle: 'short' });

type OneTimeLinkProps = { link: CreatedLink; purpose: string };

export const OneTimeLink = ({ link, purpose }: OneTimeLinkProps) => (
  <ShareLink
    url={link.url}
    purpose={purpose}
    hint={`Einmal nutzbar, gültig bis ${dateFormat.format(new Date(link.expiresAt))}. Er wird nur jetzt angezeigt.`}
  />
);
