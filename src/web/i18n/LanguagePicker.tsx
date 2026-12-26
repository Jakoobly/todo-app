import { type Language, languages } from '../../shared/i18n.ts';
import { Segmented } from '../ui/Segmented.tsx';
import { setLanguage, t, useLanguage } from './language.ts';

/** In their own words, so that everyone finds the way back. */
const names: Record<Language, string> = { de: 'Deutsch', en: 'English' };

export function LanguagePicker() {
  const language = useLanguage();
  return (
    <Segmented
      legend={t('settings.language')}
      name="language"
      options={languages.map((value) => ({ value, label: names[value] }))}
      value={language}
      onChange={setLanguage}
    />
  );
}
