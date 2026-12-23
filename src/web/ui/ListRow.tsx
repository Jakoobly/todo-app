import type { ReactNode } from 'react';
import { type Status, StatusDot } from './StatusDot.tsx';

type ListRowProps = {
  title: string;
  /** One short line, for example the due time. Everything else belongs into a sheet. */
  detail?: string;
  status?: Status | undefined;
  /** Control or symbol before the text. */
  leading?: ReactNode;
  /** Opens the details. Without it the row is plain text. */
  onOpen?: () => void;
  /** The tap acts at once instead of opening a dialog. */
  plain?: boolean;
};

export function List({ children }: { children: ReactNode }) {
  return (
    <ul className="divide-y divide-line overflow-hidden rounded-card bg-surface">{children}</ul>
  );
}

export function ListRow({ title, detail, status, leading, onOpen, plain }: ListRowProps) {
  const text = (
    <>
      <span className="block wrap-anywhere">{title}</span>
      {(detail || status) && (
        <span className="flex flex-wrap items-center gap-x-2 text-sm text-secondary">
          {status && <StatusDot status={status} />}
          {detail && <span className="wrap-anywhere">{detail}</span>}
        </span>
      )}
    </>
  );

  return (
    <li className="flex items-center gap-3 px-4">
      {leading}
      {onOpen ? (
        <button
          type="button"
          onClick={onOpen}
          aria-haspopup={plain ? undefined : 'dialog'}
          className="min-h-14 min-w-0 flex-1 cursor-pointer py-2 text-left -outline-offset-2"
        >
          {text}
        </button>
      ) : (
        <div className="flex min-h-14 min-w-0 flex-1 flex-col justify-center py-2">{text}</div>
      )}
    </li>
  );
}
