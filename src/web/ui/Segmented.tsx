import type { LucideIcon } from 'lucide-react';

type SegmentedProps<T extends string> = {
  legend: string;
  name: string;
  options: readonly { value: T; label: string; Icon?: LucideIcon }[];
  value: T;
  onChange: (value: T) => void;
};

/** One choice out of a few that fit next to each other. */
export function Segmented<T extends string>(props: SegmentedProps<T>) {
  const { legend, name, options, value, onChange } = props;
  return (
    <fieldset>
      <legend className="mb-2 text-sm text-secondary">{legend}</legend>
      <div className="flex rounded-control bg-subtle p-1">
        {options.map(({ value: option, label, Icon }) => (
          <label
            key={option}
            className="flex min-h-11 flex-1 cursor-pointer items-center justify-center gap-2 rounded-control px-1 text-center text-sm has-checked:bg-surface has-checked:font-medium has-checked:shadow-raised has-focus-visible:outline-2 has-focus-visible:outline-focus"
          >
            <input
              type="radio"
              name={name}
              value={option}
              checked={value === option}
              onChange={() => onChange(option)}
              className="sr-only"
            />
            {Icon && <Icon aria-hidden size={18} />}
            {label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
