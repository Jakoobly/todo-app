import { type ComponentProps, type ReactNode, useId } from 'react';

const box =
  'block w-full rounded-control border border-control bg-surface px-3 text-base placeholder:text-secondary';

function Labelled({ id, label, children }: { id: string; label: string; children: ReactNode }) {
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium">
        {label}
      </label>
      {children}
    </div>
  );
}

type TextAreaProps = Omit<ComponentProps<'textarea'>, 'id' | 'className'> & { label: string };

/** Grows with its text in browsers that support it. */
export function TextArea({ label, ...props }: TextAreaProps) {
  const id = useId();
  return (
    <Labelled id={id} label={label}>
      <textarea rows={4} {...props} id={id} className={`${box} field-sizing-content py-2.5`} />
    </Labelled>
  );
}

type SelectProps = Omit<ComponentProps<'select'>, 'id' | 'className'> & { label: string };

export function Select({ label, ...props }: SelectProps) {
  const id = useId();
  return (
    <Labelled id={id} label={label}>
      <select {...props} id={id} className={`${box} min-h-11`} />
    </Labelled>
  );
}
