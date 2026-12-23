import { Monitor, Moon, Sun } from 'lucide-react';
import { useState } from 'react';
import { applyTheme, currentTheme, type Theme } from './theme.ts';

const options = [
  { value: 'system', label: 'System', Icon: Monitor },
  { value: 'light', label: 'Hell', Icon: Sun },
  { value: 'dark', label: 'Dunkel', Icon: Moon },
] as const;

export function ThemePicker() {
  const [theme, setTheme] = useState<Theme>(currentTheme);

  return (
    <fieldset>
      <legend className="mb-2 text-sm text-secondary">Darstellung</legend>
      <div className="flex rounded-control bg-subtle p-1">
        {options.map(({ value, label, Icon }) => (
          <label
            key={value}
            className="flex min-h-11 flex-1 cursor-pointer items-center justify-center gap-2 rounded-control text-sm has-checked:bg-surface has-checked:font-medium has-checked:shadow-raised has-focus-visible:outline-2 has-focus-visible:outline-focus"
          >
            <input
              type="radio"
              name="theme"
              value={value}
              checked={theme === value}
              onChange={() => {
                applyTheme(value);
                setTheme(value);
              }}
              className="sr-only"
            />
            <Icon aria-hidden size={18} />
            {label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
