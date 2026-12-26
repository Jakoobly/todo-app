import { t } from '../i18n/language.ts';

const initialsOf = (name: string) => {
  const words = name.trim().split(/\s+/);
  const letters = words.length > 1 ? [words[0], words.at(-1)] : [...name.trim()].slice(0, 2);
  return letters
    .map((part) => [...(part ?? '')][0] ?? '')
    .join('')
    .toUpperCase();
};

/** Shows who takes care of a task, as initials. The full name is there for screen readers. */
export function Avatar({ name }: { name: string }) {
  return (
    <span
      title={name}
      className="inline-flex size-7 shrink-0 items-center justify-center rounded-full bg-subtle text-xs font-medium text-primary"
    >
      <span aria-hidden>{initialsOf(name)}</span>
      <span className="sr-only">{t('task.assigneeNamed', { name })}</span>
    </span>
  );
}
