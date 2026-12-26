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
  const selected = options.findIndex((option) => option.value === value);
  return (
    <fieldset>
      <legend className="mb-2 text-sm text-secondary">{legend}</legend>
      <div className="relative isolate grid auto-cols-fr grid-flow-col rounded-control bg-subtle p-1">
        {/* One field that slides to the choice. All columns are equally wide, so its own width is one step. */}
        {selected >= 0 && (
          <span
            aria-hidden
            className="segmented-thumb absolute inset-y-1 left-1 -z-10 rounded-control bg-selected shadow-raised"
            style={{
              width: `calc((100% - 0.5rem) / ${options.length})`,
              translate: `${selected * 100}%`,
            }}
          />
        )}
        {options.map(({ value: option, label, Icon }) => (
          <label
            key={option}
            className="flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-control px-1 text-center text-sm has-checked:font-medium focus-ring"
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
