const statuses = {
  overdue: { label: 'Überfällig', color: 'bg-status-red' },
  soon: { label: 'Bald fällig', color: 'bg-status-yellow' },
  done: { label: 'Erledigt', color: 'bg-status-green' },
};

export type Status = keyof typeof statuses;

/** The text is always visible, so the color never carries the meaning alone. */
export function StatusDot({ status }: { status: Status }) {
  const { label, color } = statuses[status];
  return (
    <span className="inline-flex items-center gap-1.5 text-sm whitespace-nowrap">
      <span aria-hidden className={`size-2 rounded-full ${color}`} />
      {label}
    </span>
  );
}
