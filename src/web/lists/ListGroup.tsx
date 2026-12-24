import { ChevronDown } from 'lucide-react';
import { useId } from 'react';
import type { Group, List } from '../../shared/lists.ts';
import { showToast } from '../ui/Toast.tsx';
import { errorText } from '../api/client.ts';
import { HeadingMenu } from './HeadingMenu.tsx';
import { ListRows } from './ListRows.tsx';
import { changeGroup, deleteGroup } from './queries.ts';

/** Remembers on the server whether it is open, so it looks the same on every device. */
export function ListGroup({ group, lists }: { group: Group; lists: List[] }) {
  const panelId = useId();
  const { id, name, collapsed } = group;
  const toggle = () =>
    changeGroup(id, { collapsed: !collapsed }).catch((error: unknown) =>
      showToast({ text: errorText(error) }),
    );

  return (
    <section aria-label={name}>
      <header className="mb-1 flex min-h-11 items-center">
        <h2 className="min-w-0 flex-1 font-semibold">
          <button
            type="button"
            aria-expanded={!collapsed}
            aria-controls={panelId}
            onClick={() => void toggle()}
            className="flex min-h-11 w-full cursor-pointer items-center gap-2 rounded-control px-1 text-left"
          >
            <ChevronDown
              aria-hidden
              size={18}
              className={`shrink-0 text-secondary transition-transform ${collapsed ? '-rotate-90' : ''}`}
            />
            <span className="wrap-anywhere">{name}</span>
          </button>
        </h2>
        <HeadingMenu
          heading={group}
          kind="Gruppe"
          hint="Die Listen bleiben erhalten."
          rename={(next) => changeGroup(id, { name: next })}
          remove={() => deleteGroup(id)}
        />
      </header>
      <div id={panelId} hidden={collapsed}>
        {lists.length > 0 ? (
          <ListRows lists={lists} />
        ) : (
          <p className="px-1 text-sm text-secondary">
            Noch leer. Lege Listen mit „Sortieren“ hinein.
          </p>
        )}
      </div>
    </section>
  );
}
