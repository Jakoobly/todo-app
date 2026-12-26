import { describe, expect, it } from 'vitest';
import { activeIndex, directionOf } from './navigation.ts';

const sidebar = ['/heute', '/zugewiesen', '/listen', '/erledigt', '/einstellungen'].map((to) => ({
  to,
}));
const tabs = ['/heute', '/geplant', '/listen'].map((to) => ({ to }));

describe('the navigation', () => {
  it('marks the entry a page belongs to', () => {
    expect(activeIndex(sidebar, '/listen/abc')).toBe(2);
    expect(activeIndex(sidebar, '/aufgaben/abc')).toBe(2);
    expect(activeIndex(sidebar, '/zugewiesen')).toBe(1);
    expect(activeIndex(sidebar, '/erledigt')).toBe(3);
  });

  it('falls back to the more general entry on phones', () => {
    for (const path of ['/zugewiesen', '/erledigt', '/suche', '/einstellungen', '/personen']) {
      expect(activeIndex(tabs, path), path).toBe(2);
    }
    expect(activeIndex(tabs, '/gibt-es-nicht')).toBe(-1);
    expect(activeIndex(tabs, '/')).toBe(-1);
  });

  it('moves forward into the depth and back out of it', () => {
    expect(directionOf('/listen', '/listen/abc')).toBe('forward');
    expect(directionOf('/listen/abc', '/aufgaben/def')).toBe('forward');
    expect(directionOf('/listen', '/einstellungen')).toBe('forward');
    expect(directionOf('/einstellungen', '/personen')).toBe('forward');
    expect(directionOf('/aufgaben/def', '/heute')).toBe('back');
    expect(directionOf('/heute', '/suche')).toBe('across');
  });
});
