import { CornerDownRight } from 'lucide-react';
import type { CSSProperties, ReactNode, Ref } from 'react';
import { Link } from 'react-router';
import { type Status, StatusDot } from './StatusDot.tsx';

type ListRowProps = {
  ref?: Ref<HTMLLIElement>;
  title: string;
  /** By this a list that can be sorted finds the row. */
  id?: string;
  /** Symbol right before the title. */
  icon?: ReactNode;
  /** One short line, for example the due time. Everything else belongs into a sheet. */
  detail?: string;
  status?: Status | undefined;
  /** Control or symbol before the text. */
  leading?: ReactNode;
  /** Short mark at the end, for example a person. */
  trailing?: ReactNode;
  /** How far it is set in below the row it hangs on. */
  depth?: number;
  /** Stands below the text over its whole width, for example a progress bar. */
  below?: ReactNode;
  /** Leads to another page instead of opening the details. */
  to?: string;
  /** Opens the details. Without `to` and `onOpen` the row is plain text. */
  onOpen?: () => void;
  /** The tap acts at once instead of opening a dialog. */
  plain?: boolean;
};

export function List({ children }: { children: ReactNode }) {
  return <ul className="rows overflow-hidden rounded-card bg-surface shadow-card">{children}</ul>;
}

/** Deeper rows stay here, so that a phone still has room for the title. */
const maxIndent = 3;

/** Room for the arrow. The line between the rows starts where the text does. */
const indentStyle = (depth: number): CSSProperties & Record<'--row-inset', string> => {
  const indent = Math.min(depth, maxIndent) * 1.5;
  return { paddingLeft: `${indent - 0.5}rem`, '--row-inset': `${3 + indent}rem` };
};

export function ListRow(props: ListRowProps) {
  const {
    ref,
    id,
    title,
    icon,
    detail,
    status,
    leading,
    trailing,
    below,
    to,
    onOpen,
    plain,
    depth = 0,
  } = props;
  const text = (
    <>
      <span className="flex items-center gap-2">
        {icon}
        <span className="min-w-0">
          <span className="task-title wrap-anywhere">{title}</span>
        </span>
      </span>
      {(detail || status) && (
        <span className="flex flex-wrap items-center gap-x-2 text-sm text-secondary">
          {status && <StatusDot status={status} />}
          {detail && <span className="wrap-anywhere">{detail}</span>}
        </span>
      )}
      {below}
    </>
  );
  const target = 'min-h-15 min-w-0 flex-1 cursor-pointer py-2 text-left';

  return (
    <li
      ref={ref}
      data-row={id}
      className={`flex items-center gap-3 px-4 ${leading ? 'rows-after-icon' : ''}`}
      style={depth > 0 ? indentStyle(depth) : undefined}
    >
      {depth > 0 && <CornerDownRight aria-hidden size={18} className="shrink-0 text-secondary" />}
      {leading}
      {to && (
        <Link to={to} className={`${target} flex flex-col justify-center`}>
          {text}
        </Link>
      )}
      {!to && onOpen && (
        <button
          type="button"
          onClick={onOpen}
          aria-haspopup={plain ? undefined : 'dialog'}
          className={target}
        >
          {text}
        </button>
      )}
      {!to && !onOpen && (
        <div className="flex min-h-15 min-w-0 flex-1 flex-col justify-center py-2">{text}</div>
      )}
      {trailing}
    </li>
  );
}
