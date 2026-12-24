import { createHash, randomBytes } from 'node:crypto';
import { and, eq, isNull } from 'drizzle-orm';
import type { CreatedLink } from '../../shared/people.ts';
import type { Database, Transaction } from '../db/database.ts';
import { links } from '../db/schema.ts';

const hour = 60 * 60_000;
const lifetime = { invitation: 7 * 24 * hour, 'password-reset': 24 * hour };

type LinkKind = keyof typeof lifetime;
export type Link = typeof links.$inferSelect;

export const hashToken = (token: string) => createHash('sha256').update(token).digest('hex');

type NewLink = { kind: LinkKind; appUrl: string; label?: string; userId?: string };

export function createLink(
  db: Database | Transaction,
  { kind, appUrl, label = '', userId }: NewLink,
): CreatedLink {
  const token = randomBytes(32).toString('base64url');
  const expiresAt = new Date(Date.now() + lifetime[kind]);
  db.insert(links)
    .values({ kind, label, tokenHash: hashToken(token), expiresAt, ...(userId ? { userId } : {}) })
    .run();
  // Browsers never send the part after "#", so the token does not end up in any server log.
  return { url: `${appUrl}/einladung#${token}`, expiresAt: expiresAt.toISOString() };
}

export class LinkError extends Error {
  override name = 'LinkError';
}

/** Returns the link if it can still be used, otherwise throws the reason in plain words. */
export function findUsableLink(db: Database | Transaction, token: string): Link {
  const link = db
    .select()
    .from(links)
    .where(eq(links.tokenHash, hashToken(token)))
    .get();
  if (!link) {
    throw new LinkError('Dieser Link ist ungültig. Prüfe, ob du ihn vollständig kopiert hast.');
  }
  if (link.usedAt) throw new LinkError('Dieser Link wurde schon benutzt. Melde dich einfach an.');
  if (link.revokedAt) {
    throw new LinkError('Dieser Link wurde zurückgezogen. Bitte um einen neuen.');
  }
  if (link.expiresAt <= new Date()) {
    throw new LinkError('Dieser Link ist abgelaufen. Bitte um einen neuen.');
  }
  return link;
}

/** Must run in the same transaction as whatever the link permits. */
export function redeemLink(tx: Transaction, token: string, kind: LinkKind): Link {
  const link = findUsableLink(tx, token);
  if (link.kind !== kind) throw new LinkError('Dieser Link passt nicht zu dieser Seite.');
  tx.update(links).set({ usedAt: new Date() }).where(eq(links.id, link.id)).run();
  return link;
}

export function revokeInvitation(db: Database, id: string): boolean {
  const { changes } = db
    .update(links)
    .set({ revokedAt: new Date() })
    .where(
      and(
        eq(links.id, id),
        eq(links.kind, 'invitation'),
        isNull(links.usedAt),
        isNull(links.revokedAt),
      ),
    )
    .run();
  return changes > 0;
}

/** A new link replaces earlier ones, so that only the latest message counts. */
export function createResetLink(db: Database, userId: string, appUrl: string): CreatedLink {
  return db.transaction((tx) => {
    tx.update(links)
      .set({ revokedAt: new Date() })
      .where(and(eq(links.userId, userId), isNull(links.usedAt), isNull(links.revokedAt)))
      .run();
    return createLink(tx, { kind: 'password-reset', userId, appUrl });
  });
}
