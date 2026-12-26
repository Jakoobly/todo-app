import {
  Bookmark,
  CalendarDays,
  CircleCheck,
  Ellipsis,
  List,
  type LucideIcon,
  Search,
  Settings,
  Sun,
  UserCheck,
} from 'lucide-react';
import { useState } from 'react';
import { Link, Outlet, ScrollRestoration, useLocation } from 'react-router';
import { Celebration } from '../ui/Celebration.tsx';
import { QuestionDialog } from '../ui/Question.tsx';
import { Toast } from '../ui/Toast.tsx';
import { useLanguage, t } from '../i18n/language.ts';
import type { WebText } from '../i18n/texts.ts';
import { Notices } from '../pwa/Notices.tsx';
import { DockContext, useDock } from './dock.ts';
import { activeIndex, type Direction, directionOf } from './navigation.ts';
import { useStillReturn } from './useStillReturn.ts';

type NavigationItem = { to: string; label: WebText; Icon: LucideIcon };

const today: NavigationItem = { to: '/heute', label: 'nav.today', Icon: Sun };
const planned: NavigationItem = { to: '/geplant', label: 'nav.planned', Icon: CalendarDays };
const assigned: NavigationItem = { to: '/zugewiesen', label: 'nav.assigned', Icon: UserCheck };
const flagged: NavigationItem = { to: '/markiert', label: 'nav.flagged', Icon: Bookmark };
const lists: NavigationItem = { to: '/listen', label: 'nav.lists', Icon: List };
const done: NavigationItem = { to: '/erledigt', label: 'nav.done', Icon: CircleCheck };
const search: NavigationItem = { to: '/suche', label: 'nav.search', Icon: Search };
const settings: NavigationItem = { to: '/einstellungen', label: 'nav.settings', Icon: Settings };

const sidebarItems: NavigationItem[] = [
  today,
  planned,
  assigned,
  flagged,
  lists,
  done,
  search,
  settings,
];
// Five targets fit next to each other at 360px. "Listen" also leads to "Mir zugewiesen"
// and "Markiert", "Mehr" to "Erledigt".
const tabItems: NavigationItem[] = [
  today,
  planned,
  lists,
  search,
  { ...settings, label: 'nav.more', Icon: Ellipsis },
];

/** Which way the pages move. Remembers the page before the current one. */
function useDirection(path: string): Direction {
  const [last, setLast] = useState<{ path: string; direction: Direction }>({
    path,
    direction: 'across',
  });
  if (last.path === path) return last.direction;
  const direction = directionOf(last.path, path);
  setLast({ path, direction });
  return direction;
}

type NavigationProps = { items: NavigationItem[]; path: string };

/** The page itself is "page", a page that belongs to the entry only "true". */
const currentOf = (isActive: boolean, isPage: boolean) => {
  if (!isActive) return undefined;
  return isPage ? 'page' : 'true';
};

function Sidebar({ items, path }: NavigationProps) {
  const active = activeIndex(items, path);
  return (
    <ul className="relative isolate space-y-1">
      {active >= 0 && (
        <li
          aria-hidden
          role="presentation"
          className="glide absolute inset-x-0 top-0 -z-10 h-11 rounded-control bg-subtle"
          style={{ translate: `0 ${active * 3}rem` }}
        />
      )}
      {items.map(({ to, label, Icon }, index) => (
        <li key={to}>
          <Link
            to={to}
            aria-current={currentOf(index === active, path === to)}
            className="flex min-h-11 items-center gap-3 rounded-control px-3 text-secondary transition-colors duration-300 hover:text-primary aria-[current]:font-medium aria-[current]:text-primary"
          >
            <Icon aria-hidden size={20} strokeWidth={1.75} />
            {t(label)}
          </Link>
        </li>
      ))}
    </ul>
  );
}

function TabBar({ items, path }: NavigationProps) {
  const active = activeIndex(items, path);
  return (
    <ul className="glass pointer-events-auto relative isolate mx-auto flex max-w-100 rounded-full p-1.25 shadow-float">
      {active >= 0 && (
        <li
          aria-hidden
          role="presentation"
          className="glide absolute inset-y-1.25 left-1.25 -z-10 w-[calc((100%-0.625rem)/5)] rounded-full bg-subtle"
          style={{ translate: `${active * 100}% 0` }}
        />
      )}
      {items.map(({ to, label, Icon }, index) => (
        <li key={to} className="min-w-0 flex-1">
          <Link
            to={to}
            aria-current={currentOf(index === active, path === to)}
            className="flex min-h-13 flex-col items-center justify-center gap-0.5 rounded-full text-xs font-medium text-secondary transition-colors duration-300 aria-[current]:text-primary"
          >
            <Icon aria-hidden size={22} strokeWidth={1.75} />
            {t(label)}
          </Link>
        </li>
      ))}
    </ul>
  );
}

export function AppLayout() {
  // Everything around the page changes together with the language.
  useLanguage();
  const { pathname } = useLocation();
  const direction = useDirection(pathname);
  const [dock, setDock] = useState<HTMLElement | null>(null);
  useDock(dock);
  useStillReturn();
  return (
    <>
      {/* Comes first, so that a page already knows its place when it looks where its title is. */}
      <ScrollRestoration />
      <a
        href="#inhalt"
        className="fixed top-2 left-2 z-20 -translate-y-20 rounded-control bg-primary px-4 py-2.5 text-canvas focus:translate-y-0"
      >
        {t('nav.skip')}
      </a>

      <div className="stage pt-[env(safe-area-inset-top)] pr-[env(safe-area-inset-right)] pl-[env(safe-area-inset-left)] md:flex">
        <nav
          aria-label={t('nav.main')}
          className="sticky top-0 hidden h-dvh w-62 shrink-0 overflow-y-auto border-r border-line p-3 md:block"
        >
          <p className="px-3 pt-3 pb-4 text-lg font-bold tracking-tight">To-dos</p>
          <Sidebar items={sidebarItems} path={pathname} />
        </nav>

        <main
          id="inhalt"
          tabIndex={-1}
          className="mx-auto w-full max-w-2xl min-w-0 px-4 pt-6 pb-[calc(8rem+env(safe-area-inset-bottom)+var(--dock))] outline-none md:px-8 md:pt-10 md:pb-10"
        >
          <Notices />
          <div key={pathname} className={`page-${direction}`}>
            <DockContext value={dock}>
              <Outlet />
            </DockContext>
          </div>
        </main>
      </div>

      <div className="pointer-events-none fixed inset-x-0 bottom-0 z-10 px-3.5 pb-[calc(0.875rem+env(safe-area-inset-bottom))] md:hidden">
        <div ref={setDock} className="dock" />
        <nav aria-label={t('nav.main')}>
          <TabBar items={tabItems} path={pathname} />
        </nav>
      </div>
      <Toast />
      <Celebration />
      <QuestionDialog />
    </>
  );
}
