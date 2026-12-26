import { Monitor, Moon, Sun } from 'lucide-react';
import { useState } from 'react';
import { t } from '../i18n/language.ts';
import { Segmented } from '../ui/Segmented.tsx';
import { applyTheme, currentTheme, type Theme, themes } from './theme.ts';

const icons = { system: Monitor, light: Sun, dark: Moon };

export function ThemePicker() {
  const [theme, setTheme] = useState<Theme>(currentTheme);

  return (
    <Segmented
      legend={t('settings.appearance')}
      name="theme"
      options={themes.map((option) => ({
        value: option,
        label: t(`settings.${option}`),
        Icon: icons[option],
      }))}
      value={theme}
      onChange={(value) => {
        applyTheme(value);
        setTheme(value);
      }}
    />
  );
}
