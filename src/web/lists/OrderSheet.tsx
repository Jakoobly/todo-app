import { ArrowDown, ArrowUp } from 'lucide-react';
import { useState } from 'react';
import { flushSync } from 'react-dom';
import { FormSheet } from '../ui/FormSheet.tsx';

type Item = { id: string; title: string };
type OrderSheetProps = {
  items: Item[];
  save: (ids: string[]) => Promise<unknown>;
  onClose: () => void;
};

const button =
  'inline-flex size-11 cursor-pointer items-center justify-center rounded-control hover:bg-subtle disabled:cursor-default disabled:opacity-30';

/** Moves entries with buttons, which works the same with a finger, a mouse and the keyboard. */
export function OrderSheet({ items, save, onClose }: OrderSheetProps) {
  const [order, setOrder] = useState(items);
  const [announcement, setAnnouncement] = useState('');

  function move(item: Item, step: 1 | -1, target: HTMLButtonElement) {
    const position = order.indexOf(item) + step;
    const others = order.filter((other) => other !== item);
    // The browser drops the focus when a row changes its place, so it is set again right after.
    flushSync(() => {
      setOrder([...others.slice(0, position), item, ...others.slice(position)]);
      setAnnouncement(`${item.title} ist jetzt an Stelle ${position + 1} von ${order.length}`);
    });
    target.focus();
  }

  return (
    <FormSheet title="Reihenfolge" onClose={onClose} save={() => save(order.map(({ id }) => id))}>
      <input type="hidden" name="order" value={order.map(({ id }) => id).join()} />
      <ol className="divide-y divide-line rounded-card bg-surface">
        {order.map((item, index) => (
          <li key={item.id} className="flex min-h-12 items-center gap-1 pr-1 pl-4">
            <span className="min-w-0 flex-1 truncate">{item.title}</span>
            <button
              type="button"
              aria-label={`${item.title} nach oben`}
              disabled={index === 0}
              onClick={(event) => move(item, -1, event.currentTarget)}
              className={button}
            >
              <ArrowUp aria-hidden size={20} />
            </button>
            <button
              type="button"
              aria-label={`${item.title} nach unten`}
              disabled={index === order.length - 1}
              onClick={(event) => move(item, 1, event.currentTarget)}
              className={button}
            >
              <ArrowDown aria-hidden size={20} />
            </button>
          </li>
        ))}
      </ol>
      <output className="sr-only">{announcement}</output>
    </FormSheet>
  );
}
