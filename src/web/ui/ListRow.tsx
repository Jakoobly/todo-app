import type { ReactNode } from 'react';

type ListRowProps = {
  title: string;
  detail?: string;
  /** Control or symbol before the text. */
  leading?: ReactNode;
  trailing?: ReactNode;
};

export function List({ children }: { children: ReactNode }) {
  return (
    <ul className="divide-y divide-line overflow-hidden rounded-card bg-surface">{children}</ul>
  );
}

export function ListRow({ title, detail, leading, trailing }: ListRowProps) {
  return (
    <li className="flex min-h-14 items-center gap-3 px-4 py-2">
      {leading}
      <div className="min-w-0 flex-1">
        <p className="wrap-anywhere">{title}</p>
        {detail && <p className="text-sm wrap-anywhere text-secondary">{detail}</p>}
      </div>
      {trailing}
    </li>
  );
}
