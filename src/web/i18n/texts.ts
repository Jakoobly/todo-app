import type { KeyOf, TranslationOf } from '../../shared/i18n.ts';
import type { de } from './de.ts';

export type WebTexts = TranslationOf<typeof de>;
export type WebText = KeyOf<typeof de>;
