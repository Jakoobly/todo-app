import type { ComponentProps } from 'react';

const variants = {
  primary: 'bg-primary text-canvas',
  secondary: 'bg-subtle text-primary',
  plain: 'text-primary hover:bg-subtle',
  danger: 'bg-subtle text-danger',
};

type ButtonProps = ComponentProps<'button'> & { variant?: keyof typeof variants };

export function Button({
  variant = 'secondary',
  type = 'button',
  className = '',
  ...props
}: ButtonProps) {
  return (
    <button
      {...props}
      // oxlint-disable-next-line react/button-has-type -- the default above is "button"
      type={type}
      className={`inline-flex min-h-11 min-w-11 cursor-pointer items-center justify-center gap-2 rounded-control px-4 font-medium transition-[opacity,scale] duration-200 hover:opacity-85 active:scale-97 active:opacity-70 disabled:cursor-not-allowed disabled:opacity-45 ${variants[variant]} ${className}`}
    />
  );
}
