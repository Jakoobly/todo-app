import { ChevronLeft } from 'lucide-react';
import { type ReactNode, type RefObject, useLayoutEffect, useRef, useState } from 'react';
import { Link } from 'react-router';

type PageProps = {
  title: string;
  /** One short line above the title. */
  overline?: string;
  /** The page above this one. */
  back?: { to: string; label: string };
  /** One button next to the title. */
  action?: ReactNode;
  children: ReactNode;
};

/** True while an element is scrolled away over the upper edge of the screen. */
function useIsAbove(ref: RefObject<HTMLElement | null>): boolean {
  const [above, setAbove] = useState(false);
  useLayoutEffect(() => {
    if (!ref.current) return undefined;
    // The observer answers a moment too late for a page that opens already scrolled.
    setAbove(ref.current.getBoundingClientRect().bottom < 0);
    const observer = new IntersectionObserver(([entry]) => {
      setAbove(entry !== undefined && !entry.isIntersecting && entry.boundingClientRect.top < 0);
    });
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, [ref]);
  return above;
}

export function Page({ title, overline, back, action, children }: PageProps) {
  const header = useRef<HTMLElement>(null);
  const isScrolled = useIsAbove(header);

  return (
    <>
      <div aria-hidden className="sticky top-0 z-10 h-0 md:hidden">
        <div className="page-bar glass" data-title={title} data-shown={isScrolled || undefined} />
      </div>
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
      <header ref={header} className="mb-6 flex min-h-11 items-center justify-between gap-3">
        <div className="min-w-0">
          {overline && <p className="text-secondary">{overline}</p>}
          <h1 className="text-[2.125rem] leading-tight font-bold tracking-[-0.028em] wrap-anywhere">
            {title}
          </h1>
        </div>
        {action}
      </header>
      {children}
    </>
  );
}
