import { t } from '../i18n/language.ts';

const colors = {
  overdue: 'bg-status-red',
  soon: 'bg-status-yellow',
  done: 'bg-status-green',
};

export type Status = keyof typeof colors;

/** The text is always visible, so the color never carries the meaning alone. */
export function StatusDot({ status }: { status: Status }) {
  return (
    <span className="inline-flex items-center gap-1.5 text-sm whitespace-nowrap">
      <span aria-hidden className={`size-2 rounded-full ${colors[status]}`} />
      {t(`urgency.${status}`)}
    </span>
  );
}
