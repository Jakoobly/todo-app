import { maxTags, tagKey, tagSchema } from '../../shared/tasks.ts';

/** Adds what was typed. Several tags can be separated by commas. */
export function addTags(tags: string[], text: string): string[] {
  const added = text.split(',').flatMap((part) => tagSchema.safeParse(part).data ?? []);
  const all = new Map(tags.map((tag) => [tagKey(tag), tag]));
  for (const tag of added) if (!all.has(tagKey(tag))) all.set(tagKey(tag), tag);
  return [...all.values()].slice(0, maxTags);
}

/** Known tags that fit what is being typed and are not chosen yet. */
export function suggestTags(known: string[], tags: string[], text: string): string[] {
  const chosen = new Set(tags.map(tagKey));
  const typed = tagKey(tagSchema.safeParse(text).data ?? '');
  return known
    .filter((tag) => !chosen.has(tagKey(tag)) && tagKey(tag).includes(typed))
    .toSorted((a, b) => Number(tagKey(b).startsWith(typed)) - Number(tagKey(a).startsWith(typed)))
    .slice(0, 8);
}
