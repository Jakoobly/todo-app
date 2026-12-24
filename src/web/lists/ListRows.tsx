import { ChevronRight, Users } from 'lucide-react';
import { Link } from 'react-router';
import type { List } from '../../shared/lists.ts';
import { sharedText } from './sharing.ts';

export const ListRows = ({ lists }: { lists: List[] }) => (
  <ul className="divide-y divide-line overflow-hidden rounded-card bg-surface">
    {lists.map((list) => (
      <li key={list.id}>
        <Link to={`/listen/${list.id}`} className="flex min-h-14 items-center gap-3 px-4 py-2">
          <span className="min-w-0 flex-1">
            <span className="block wrap-anywhere">{list.name}</span>
            {list.members.length > 1 && (
              <span className="flex items-center gap-1.5 text-sm text-secondary">
                <Users aria-hidden size={14} className="shrink-0" />
                <span className="truncate">{sharedText(list)}</span>
              </span>
            )}
          </span>
          <ChevronRight aria-hidden size={18} className="text-secondary" />
        </Link>
      </li>
    ))}
  </ul>
);
