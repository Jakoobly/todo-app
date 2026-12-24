import { expect, it } from 'vitest';
import { completeUrl } from './queries.ts';

it.each([
  ['example.org', 'https://example.org'],
  [' example.org/a?b=c:d ', 'https://example.org/a?b=c:d'],
  ['example.org:8080/x', 'https://example.org:8080/x'],
  ['http://example.org', 'http://example.org'],
  // Stays as it is, so that the server refuses it.
  ['javascript:alert(1)', 'javascript:alert(1)'],
])('completes %s', (text, url) => {
  expect(completeUrl(text)).toBe(url);
});
