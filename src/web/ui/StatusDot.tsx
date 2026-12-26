import { t } from '../i18n/language.ts';

const colors = {
  overdue: 'bg-status-red',
  soon: 'bg-status-yellow',
  done: 'bg-status-green',
};

export type Status = keyof typeof colors;

type StatusDotProps = {
  status: Status;
  /** Only where a visible text next to it already says the same, so that color is never alone. */
  short?: boolean;
};

export function StatusDot({ status, short = false }: StatusDotProps) {
  return (
    <span className="inline-flex items-center gap-1.5 text-sm whitespace-nowrap">
      <span aria-hidden className={`size-2 rounded-full ${colors[status]}`} />
      <span className={short ? 'sr-only' : undefined}>{t(`urgency.${status}`)}</span>
    </span>
  );
}
