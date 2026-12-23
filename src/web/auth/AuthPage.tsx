import type { ReactNode } from 'react';

/** Frame for everything before the app itself: one task, nothing else. */
export function AuthPage({ title, children }: { title: string; children: ReactNode }) {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-sm flex-col justify-center px-4 py-10">
      <title>{`${title} · To-dos`}</title>
      <h1 className="mb-6 text-3xl font-bold tracking-tight">{title}</h1>
      {children}
    </main>
  );
}
