import type { Context } from 'hono';
import { accepts } from 'hono/accepts';
import {
  createTranslator,
  defaultLanguage,
  type Language,
  languages,
  type Values,
} from '../../shared/i18n.ts';
import { de } from './de.ts';
import { en } from './en.ts';
import type { ServerText, ServerTexts } from './texts.ts';

const translator = createTranslator<ServerTexts>({ de, en });

/** The web app sends its chosen language with every request. */
export function languageOf(c: Context): Language {
  const wanted = accepts(c, {
    header: 'Accept-Language',
    supports: [...languages],
    default: defaultLanguage,
  });
  return languages.find((language) => language === wanted) ?? defaultLanguage;
}

export const translate = (c: Context, key: ServerText, values?: Values): string =>
  translator(languageOf(c), key, values);
