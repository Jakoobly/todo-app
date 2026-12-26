import { ArrowUpDown } from 'lucide-react';
import { t } from '../i18n/language.ts';

/**
 * Everyone who can drag rows does not need this, so it only appears for the keyboard. Screen
 * readers find it too.
 */
export function SortButton({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      aria-haspopup="dialog"
      onClick={onClick}
      // Lies above the list instead of moving it, or a click right after would miss its row.
      className="sr-only focus:not-sr-only focus:absolute focus:-top-5 focus:right-0 focus:z-10 focus:flex focus:min-h-11 focus:cursor-pointer focus:items-center focus:gap-2 focus:rounded-control focus:bg-surface focus:px-4 focus:shadow-float"
    >
      <ArrowUpDown aria-hidden size={18} /> {t('lists.sortTasks')}
    </button>
  );
}
