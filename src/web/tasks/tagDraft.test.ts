import { expect, it } from 'vitest';
import { findIcons } from './icons.ts';
import { addTags, suggestTags } from './tagDraft.ts';

it('adds typed tags once, however they are written', () => {
  expect(addTags([], ' #Einkauf ')).toEqual(['Einkauf']);
  expect(addTags(['Einkauf'], 'einkauf, Baumarkt,, #')).toEqual(['Einkauf', 'Baumarkt']);
  expect(addTags([], Array.from({ length: 12 }, (_, index) => `t${index}`).join())).toHaveLength(
    10,
  );
});

it('suggests known tags while typing', () => {
  const known = ['Baumarkt', 'Einkauf', 'Markt'];
  expect(suggestTags(known, [], '')).toEqual(known);
  expect(suggestTags(known, [], '#mar')).toEqual(['Markt', 'Baumarkt']);
  expect(suggestTags(known, ['EINKAUF'], 'ein')).toEqual([]);
});

it('finds symbols by name and by fitting words', () => {
  expect(findIcons('')).toHaveLength(73);
  expect(findIcons('Hund')).toEqual(['dog']);
  expect(findIcons('geb kuchen')).toEqual(['cake']);
  expect(findIcons('xyz')).toEqual([]);
});
