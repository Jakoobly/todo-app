/**
 * Makes texts comparable for the search: "MÜLL", "müll" and "mull" become the same. SQLite itself
 * only knows upper and lower case for the letters A to Z.
 */
export const foldText = (text: string): string =>
  text.normalize('NFKD').replaceAll(/\p{M}/gu, '').toLowerCase().replaceAll('ß', 'ss');
