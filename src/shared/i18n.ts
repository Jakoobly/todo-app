import { createInstance } from 'i18next';

/** To add a language: a line here, in public/language.js, and the files next to each de.ts. */
export const languages = ['de', 'en'] as const;
export type Language = (typeof languages)[number];
export const defaultLanguage: Language = 'de';

export type Texts = { [key: string]: string | Texts };

/** The same keys with other words. */
export type TranslationOf<T> = {
  [K in keyof T]: T[K] extends string ? string : TranslationOf<T[K]>;
};

type WithoutPlural<K extends string> = K extends `${infer Name}_${'one' | 'other'}` ? Name : K;

/** Every key as "group.name". Plural forms share one key and need the value "count". */
export type KeyOf<T> = {
  [K in keyof T & string]: T[K] extends string ? WithoutPlural<K> : `${K}.${KeyOf<T[K]>}`;
}[keyof T & string];

export type Values = Record<string, string | number>;

/** Returns a function that looks up a text and fills in values such as {{name}}. */
export function createTranslator<T extends Texts>(texts: Record<Language, T>) {
  const instance = createInstance();
  void instance.init({
    resources: Object.fromEntries(
      languages.map((language) => [language, { translation: texts[language] }]),
    ),
    fallbackLng: defaultLanguage,
    supportedLngs: languages,
    // Everything is already loaded, so that the first text is there at once.
    initAsync: false,
    // React and JSON escape on their own.
    interpolation: { escapeValue: false },
  });
  // The key is checked here, so that i18next does not have to know the texts of web and server.
  const lookUp: (key: string, options: Values) => string = instance.t;
  return (language: Language, key: KeyOf<T>, values: Values = {}) =>
    lookUp(key, { ...values, lng: language });
}
