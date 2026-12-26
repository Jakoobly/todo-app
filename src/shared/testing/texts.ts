import type { Texts } from '../i18n.ts';

/** Every text as "group.name" with the values it uses, so that languages can be compared. */
const outline = (texts: Texts, prefix = ''): string[] =>
  Object.entries(texts).flatMap(([key, text]) => {
    if (typeof text !== 'string') return outline(text, `${prefix}${key}.`);
    const values = [...text.matchAll(/{{(\w+)}}/g)].map(([, name]) => name).toSorted();
    return `${prefix}${key}(${values.join(', ')})`;
  });

/** Texts that only one side has that use other values. */
export function differences(one: Texts, other: Texts): string[] {
  const [left, right] = [outline(one), outline(other)];
  return [
    ...left.filter((text) => !right.includes(text)),
    ...right.filter((text) => !left.includes(text)),
  ];
}
