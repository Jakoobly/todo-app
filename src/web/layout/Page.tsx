import { ChevronLeft } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router';

type PageProps = {
  title: string;
  /** The page above this one. */
  back?: { to: string; label: string };
  /** One button next to the title. */
  action?: ReactNode;
  children: ReactNode;
};

export function Page({ title, back, action, children }: PageProps) {
  return (
    <>
      <title>{`${title} · To-dos`}</title>
      {back && (
        <Link
          to={back.to}
          className="-ml-1.5 inline-flex min-h-11 max-w-full items-center gap-1 rounded-control pr-3 text-secondary"
        >
          <ChevronLeft aria-hidden size={20} className="shrink-0" />
          <span className="truncate">{back.label}</span>
        </Link>
      )}
      <header className="mb-6 flex min-h-11 items-center justify-between gap-3">
        <h1 className="min-w-0 text-3xl font-bold tracking-tight wrap-anywhere">{title}</h1>
        {action}
      </header>
      {children}
    </>
  );
}
