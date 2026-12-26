import type { KeyOf, TranslationOf } from '../../shared/i18n.ts';
import type { de } from './de.ts';

export type ServerTexts = TranslationOf<typeof de>;
export type ServerText = KeyOf<typeof de>;
