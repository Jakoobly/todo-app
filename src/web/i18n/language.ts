import { useSyncExternalStore } from 'react';
import {
  createTranslator,
  defaultLanguage,
  type Language,
  languages,
  type Values,
} from '../../shared/i18n.ts';
import { de } from './de.ts';
import { en } from './en.ts';
import type { WebText, WebTexts } from './texts.ts';

const storageKey = 'language';
/** How dates are written. British English keeps the day in front and 24 hours. */
const locales: Record<Language, string> = { de: 'de-DE', en: 'en-GB' };

const translator = createTranslator<WebTexts>({ de, en });
const listeners = new Set<() => void>();

// public/language.js has already chosen. Unit tests run without a page.
const chosen = typeof document === 'undefined' ? undefined : document.documentElement.lang;
let current = languages.find((language) => language === chosen) ?? defaultLanguage;

export const currentLanguage = () => current;
export const currentLocale = () => locales[current];

/**
 * The text in the current language. Call it while rendering or when something happens, never at
 * the top of a module: the result would keep the old language after a change.
 */
export const t = (key: WebText, values?: Values): string => translator(current, key, values);

export function setLanguage(language: Language) {
  current = language;
  if (typeof document !== 'undefined') document.documentElement.lang = language;
  try {
    localStorage.setItem(storageKey, language);
  } catch {
    // Storage can be blocked; the choice then lasts until the page is closed.
  }
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/**
 * Renders the component again after a change. Only needed in what is on screen next to the
 * language choice, because everything else is rendered anew when it opens.
 */
export const useLanguage = (): Language => useSyncExternalStore(subscribe, currentLanguage);
