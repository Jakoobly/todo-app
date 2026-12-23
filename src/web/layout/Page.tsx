import type { ReactNode } from 'react';

export function Page({ title, children }: { title: string; children: ReactNode }) {
  return (
    <>
      <title>{`${title} · To-dos`}</title>
      <h1 className="mb-6 text-3xl font-bold tracking-tight">{title}</h1>
      {children}
    </>
  );
}
