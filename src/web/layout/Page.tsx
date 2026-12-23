import type { ReactNode } from 'react';

type PageProps = {
  title: string;
  /** One button next to the title. */
  action?: ReactNode;
  children: ReactNode;
};

export function Page({ title, action, children }: PageProps) {
  return (
    <>
      <title>{`${title} · To-dos`}</title>
      <header className="mb-6 flex min-h-11 items-center justify-between gap-3">
        <h1 className="min-w-0 text-3xl font-bold tracking-tight wrap-anywhere">{title}</h1>
        {action}
      </header>
      {children}
    </>
  );
}
