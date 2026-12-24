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
import { NavLink, Outlet, ScrollRestoration } from 'react-router';
import { QuestionDialog } from '../ui/Question.tsx';
import { Toast } from '../ui/Toast.tsx';
import { Notices } from '../pwa/Notices.tsx';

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

export function AppLayout() {
  return (
    <div className="pt-[env(safe-area-inset-top)] pr-[env(safe-area-inset-right)] pl-[env(safe-area-inset-left)] md:flex">
      <a
        href="#inhalt"
        className="fixed top-2 left-2 z-20 -translate-y-20 rounded-control bg-primary px-4 py-2.5 text-canvas focus:translate-y-0"
      >
        Zum Inhalt springen
      </a>

      <nav
        aria-label="Hauptnavigation"
        className="sticky top-0 hidden h-dvh w-60 shrink-0 border-r border-line p-3 md:block"
      >
        <p className="px-3 pt-3 pb-4 text-lg font-semibold">To-dos</p>
        <ul className="space-y-1">
          {sidebarItems.map(({ to, label, Icon }) => (
            <li key={to}>
              <NavLink
                to={to}
                className="flex min-h-11 items-center gap-3 rounded-control px-3 hover:bg-subtle aria-[current=page]:bg-subtle aria-[current=page]:font-medium"
              >
                <Icon aria-hidden size={20} />
                {label}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>

      <main
        id="inhalt"
        tabIndex={-1}
        className="mx-auto w-full max-w-2xl min-w-0 px-4 pt-6 pb-[calc(7rem+env(safe-area-inset-bottom))] outline-none md:px-8 md:pt-10 md:pb-10"
      >
        <Notices />
        <Outlet />
      </main>

      <nav
        aria-label="Hauptnavigation"
        className="fixed inset-x-0 bottom-0 z-10 border-t border-line bg-surface pb-[env(safe-area-inset-bottom)] md:hidden"
      >
        <ul className="flex">
          {tabItems.map(({ to, label, Icon }) => (
            <li key={to} className="min-w-0 flex-1">
              <NavLink
                to={to}
                className="flex min-h-14 flex-col items-center justify-center gap-0.5 text-xs text-secondary aria-[current=page]:font-semibold aria-[current=page]:text-primary"
              >
                <Icon aria-hidden size={22} />
                {label}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
      <Toast />
      <QuestionDialog />
      <ScrollRestoration />
    </div>
  );
}
