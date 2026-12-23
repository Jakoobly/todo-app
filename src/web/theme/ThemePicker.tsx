import { Monitor, Moon, Sun } from 'lucide-react';
import { useState } from 'react';
import { Segmented } from '../ui/Segmented.tsx';
import { applyTheme, currentTheme, type Theme } from './theme.ts';

const options = [
  { value: 'system', label: 'System', Icon: Monitor },
  { value: 'light', label: 'Hell', Icon: Sun },
  { value: 'dark', label: 'Dunkel', Icon: Moon },
] as const;

export function ThemePicker() {
  const [theme, setTheme] = useState<Theme>(currentTheme);

  return (
    <Segmented
      legend="Darstellung"
      name="theme"
      options={options}
      value={theme}
      onChange={(value) => {
        applyTheme(value);
        setTheme(value);
      }}
    />
  );
}
