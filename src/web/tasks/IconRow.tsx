import { Shapes } from 'lucide-react';
import { useState } from 'react';
import type { IconName } from '../../shared/icons.ts';
import { t } from '../i18n/language.ts';
import { Button } from '../ui/Button.tsx';
import { DetailRow } from '../ui/DetailRow.tsx';
import { TextField } from '../ui/TextField.tsx';
import { findIcons, iconLabel, icons } from './icons.ts';

type IconRowProps = { value: IconName | null; onChange: (icon: IconName | null) => void };

/** Chooses the symbol of a task from a fixed selection. */
export function IconRow({ value, onChange }: IconRowProps) {
  const [text, setText] = useState('');
  const found = findIcons(text);

  return (
    <DetailRow
      icon={value ? icons[value] : Shapes}
      label={t('task.icon')}
      value={value ? iconLabel(value) : ''}
    >
      <input type="hidden" name="icon" value={value ?? ''} />
      <TextField
        label={t('task.findIcon')}
        type="search"
        value={text}
        onChange={(event) => setText(event.target.value)}
        // Enter would otherwise save the whole form.
        onKeyDown={(event) => event.key === 'Enter' && event.preventDefault()}
        autoComplete="off"
      />
      <div className="mt-3 grid max-h-60 grid-cols-[repeat(auto-fill,minmax(2.75rem,1fr))] gap-1 overflow-y-auto p-0.5">
        {found.map((name) => {
          const Icon = icons[name];
          const label = iconLabel(name);
          return (
            <button
              key={name}
              type="button"
              aria-label={label}
              title={label}
              aria-pressed={name === value}
              onClick={() => onChange(name)}
              className="inline-flex min-h-11 cursor-pointer items-center justify-center rounded-control transition-colors duration-200 hover:bg-subtle aria-pressed:bg-primary aria-pressed:text-canvas"
            >
              <Icon aria-hidden size={22} strokeWidth={1.5} />
            </button>
          );
        })}
      </div>
      <output className="block text-sm text-secondary">
        {found.length === 0 && t('task.noIcon')}
      </output>
      {value && (
        <Button className="mt-2 w-full" onClick={() => onChange(null)}>
          {t('task.removeIcon')}
        </Button>
      )}
    </DetailRow>
  );
}
