import { type ComponentProps, useId } from 'react';

type TextFieldProps = Omit<ComponentProps<'input'>, 'id'> & {
  label: string;
  hint?: string;
  error?: string | undefined;
};

export function TextField({ label, hint, error, className = '', ...props }: TextFieldProps) {
  const id = useId();
  const description = error ?? hint;

  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium">
        {label}
      </label>
      <input
        // Without an end, browsers accept years with six digits, which are no dates for the app.
        {...(props.type === 'date' ? { max: '9998-12-31' } : {})}
        {...props}
        id={id}
        aria-invalid={error ? true : undefined}
        aria-describedby={description ? `${id}-description` : undefined}
        // 16px text keeps iOS from zooming into the field.
        className="block min-h-11 w-full rounded-control border border-control bg-surface px-3 text-base placeholder:text-secondary aria-invalid:border-danger"
      />
      {description && (
        <p
          id={`${id}-description`}
          className={`mt-1.5 text-sm ${error ? 'text-danger' : 'text-secondary'}`}
        >
          {description}
        </p>
      )}
    </div>
  );
}
