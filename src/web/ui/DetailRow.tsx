import { ChevronDown, ChevronRight, type LucideIcon } from 'lucide-react';
import { type ReactNode, useId, useState } from 'react';
import { flushSync } from 'react-dom';

type DetailRowProps = {
  icon: LucideIcon;
  label: string;
  /** Short summary, visible while the row is closed. */
  value?: string;
  children: ReactNode;
};

export function DetailGroup({ children }: { children: ReactNode }) {
  return <div className="rows rows-after-icon rounded-card bg-surface shadow-card">{children}</div>;
}

/** One line that shows its value and opens the matching field on tap. */
export function DetailRow({ icon: Icon, label, value, children }: DetailRowProps) {
  const [open, setOpen] = useState(false);
  const panelId = useId();

  return (
    <div>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen(!open)}
        className="flex min-h-12 w-full cursor-pointer items-center gap-3 rounded-card px-4 text-left"
      >
        <Icon aria-hidden size={20} className="shrink-0 text-secondary" />
        <span className="flex-1">{label}</span>
        {value && <span className="min-w-0 truncate text-secondary">{value}</span>}
        <ChevronDown
          aria-hidden
          size={18}
          className={`shrink-0 text-secondary transition-transform duration-400 ease-glide ${open ? 'rotate-180' : ''}`}
        />
      </button>
      <div
        id={panelId}
        data-open={open || undefined}
        // The browser wants to point at an invalid field right after this event. In a closed row it
        // could not, and "Sichern" would seem to do nothing.
        onInvalidCapture={() => flushSync(() => setOpen(true))}
        // What opened below the edge of the sheet comes into view.
        onTransitionEnd={(event) => {
          if (open && event.target === event.currentTarget) {
            event.currentTarget.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
          }
        }}
        className="fold"
      >
        <div>
          <div className="px-4 pt-1 pb-4">{children}</div>
        </div>
      </div>
    </div>
  );
}

type ActionRowProps = {
  icon: LucideIcon;
  label: string;
  value?: string;
  opens?: 'dialog' | 'page';
  onClick: () => void;
};

/** Looks like a DetailRow, but opens a sheet of its own or another page. */
export const ActionRow = ({
  icon: Icon,
  label,
  value,
  opens = 'dialog',
  onClick,
}: ActionRowProps) => (
  <button
    type="button"
    aria-haspopup={opens === 'dialog' ? 'dialog' : undefined}
    onClick={onClick}
    className="flex min-h-12 w-full cursor-pointer items-center gap-3 rounded-card px-4 text-left"
  >
    <Icon aria-hidden size={20} className="shrink-0 text-secondary" />
    <span className="flex-1">{label}</span>
    {value && <span className="min-w-0 truncate text-secondary">{value}</span>}
    <ChevronRight aria-hidden size={18} className="shrink-0 text-secondary" />
  </button>
);
