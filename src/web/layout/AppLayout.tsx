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
import { Notices } from '../pwa/Notices.tsx';
import { activeIndex, type Direction, directionOf } from './navigation.ts';

type NavigationItem = { to: string; label: string; Icon: LucideIcon };

const today = { to: '/heute', label: 'Heute', Icon: Sun };
const planned = { to: '/geplant', label: 'Geplant', Icon: CalendarDays };
const assigned = { to: '/zugewiesen', label: 'Mir zugewiesen', Icon: UserCheck };
const flagged = { to: '/markiert', label: 'Markiert', Icon: Bookmark };
const lists = { to: '/listen', label: 'Listen', Icon: List };
const done = { to: '/erledigt', label: 'Erledigt', Icon: CircleCheck };
const search = { to: '/suche', label: 'Suche', Icon: Search };
const settings = { to: '/einstellungen', label: 'Einstellungen', Icon: Settings };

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
  { ...settings, label: 'Mehr', Icon: Ellipsis },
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
            {label}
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
            {label}
          </Link>
        </li>
      ))}
    </ul>
  );
}

export function AppLayout() {
  const { pathname } = useLocation();
  const direction = useDirection(pathname);
  return (
    <>
      <a
        href="#inhalt"
        className="fixed top-2 left-2 z-20 -translate-y-20 rounded-control bg-primary px-4 py-2.5 text-canvas focus:translate-y-0"
      >
        Zum Inhalt springen
      </a>

      <div className="stage pt-[env(safe-area-inset-top)] pr-[env(safe-area-inset-right)] pl-[env(safe-area-inset-left)] md:flex">
        <nav
          aria-label="Hauptnavigation"
          className="sticky top-0 hidden h-dvh w-62 shrink-0 overflow-y-auto border-r border-line p-3 md:block"
        >
          <p className="px-3 pt-3 pb-4 text-lg font-bold tracking-tight">To-dos</p>
          <Sidebar items={sidebarItems} path={pathname} />
        </nav>

        <main
          id="inhalt"
          tabIndex={-1}
          className="mx-auto w-full max-w-2xl min-w-0 px-4 pt-6 pb-[calc(8rem+env(safe-area-inset-bottom))] outline-none md:px-8 md:pt-10 md:pb-10"
        >
          <Notices />
          <div key={pathname} className={`page-${direction}`}>
            <Outlet />
          </div>
        </main>
      </div>

      <nav
        aria-label="Hauptnavigation"
        className="pointer-events-none fixed inset-x-0 bottom-0 z-10 px-3.5 pb-[calc(0.875rem+env(safe-area-inset-bottom))] md:hidden"
      >
        <TabBar items={tabItems} path={pathname} />
      </nav>
      <Toast />
      <Celebration />
      <QuestionDialog />
      <ScrollRestoration />
    </>
  );
}
