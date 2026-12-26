import { ArrowDown, ArrowUp, CornerDownRight, GripVertical } from 'lucide-react';
import { type PointerEvent, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import type { Order } from '../../shared/lists.ts';
import { t } from '../i18n/language.ts';
import { FormSheet } from '../ui/FormSheet.tsx';
import { type Line, move, neighboursOf, orderOf } from './moves.ts';

type OrderSheetProps = {
  lines: Line[];
  save: (order: Order) => Promise<unknown>;
  onClose: () => void;
};

const button =
  'inline-flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-control hover:bg-subtle disabled:cursor-default disabled:opacity-30';

/** Moves entries by dragging the handle or with the buttons, which also work with the keyboard. */
export function OrderSheet({ lines: before, save, onClose }: OrderSheetProps) {
  const [lines, setLines] = useState(before);
  const [announcement, setAnnouncement] = useState('');
  const [dragged, setDragged] = useState<string>();
  const rows = useRef(new Map<string, HTMLLIElement>());

  /** Returns whether there was still something to change places with. */
  function step(line: Line, direction: 1 | -1): boolean {
    const next = move(lines, line.id, direction);
    if (next === lines) return false;
    const heading = next
      .slice(0, next.indexOf(line))
      .findLast(({ isHeading }) => isHeading && !line.isHeading);
    const place = { title: line.title, row: next.indexOf(line) + 1, total: next.length };
    // Everything has to be in its new place before the focus is set or the next step is measured.
    flushSync(() => {
      setLines(next);
      setAnnouncement(
        heading
          ? t('lists.movedBelow', { ...place, heading: heading.title })
          : t('lists.moved', place),
      );
    });
    return true;
  }

  function drag({ clientY }: PointerEvent) {
    const start = lines.findIndex(({ id }) => id === dragged);
    const line = lines[start];
    const row = line && rows.current.get(line.id);
    if (!row) return;
    const { top } = row.getBoundingClientRect();
    const heightBelow = neighboursOf(lines, start, 1)
      .map(({ id }) => rows.current.get(id)?.offsetHeight ?? 0)
      .reduce((sum, height) => sum + height, 0);
    // Only once the finger is where the row would then be. Otherwise it would jump back and forth.
    if (clientY < top) step(line, -1);
    else if (heightBelow > 0 && clientY > top + heightBelow) step(line, 1);
    row.scrollIntoView({ block: 'nearest' });
  }

  const drop = () => setDragged(undefined);

  return (
    <FormSheet title={t('lists.order')} onClose={onClose} save={() => save(orderOf(lines))}>
      <input type="hidden" name="order" value={JSON.stringify(orderOf(lines))} />
      <ol
        // The list keeps the pointer, because the row itself changes its place while it is dragged.
        onPointerMove={dragged ? drag : undefined}
        onPointerUp={drop}
        onPointerCancel={drop}
        className={`rows rounded-card bg-surface shadow-card ${dragged ? 'select-none' : ''}`}
      >
        {lines.map((line, index) => (
          <li
            key={line.id}
            ref={(row) => {
              if (row) rows.current.set(line.id, row);
              return () => void rows.current.delete(line.id);
            }}
            className={`flex min-h-12 items-center pr-1 ${dragged === line.id ? 'bg-subtle' : ''}`}
          >
            <span
              aria-hidden
              onPointerDown={(event) => {
                if (event.button !== 0) return;
                event.currentTarget.closest('ol')?.setPointerCapture(event.pointerId);
                setDragged(line.id);
              }}
              className="inline-flex size-11 shrink-0 cursor-grab touch-none items-center justify-center text-secondary"
            >
              <GripVertical size={20} />
            </span>
            <span
              className={`flex min-w-0 flex-1 items-center gap-2 ${line.isHeading ? 'font-semibold' : 'pl-2'}`}
              style={
                line.depth > 1 ? { paddingLeft: `${Math.min(line.depth, 3) - 0.5}rem` } : undefined
              }
            >
              {line.depth > 0 && (
                <CornerDownRight aria-hidden size={16} className="shrink-0 text-secondary" />
              )}
              <span className="truncate">{line.title}</span>
            </span>
            <button
              type="button"
              aria-label={t('lists.moveUp', { title: line.title })}
              disabled={neighboursOf(lines, index, -1).length === 0}
              onClick={(event) => {
                const target = event.currentTarget;
                // The browser drops the focus when a row changes its place.
                if (step(line, -1)) target.focus();
              }}
              className={button}
            >
              <ArrowUp aria-hidden size={20} />
            </button>
            <button
              type="button"
              aria-label={t('lists.moveDown', { title: line.title })}
              disabled={neighboursOf(lines, index, 1).length === 0}
              onClick={(event) => {
                const target = event.currentTarget;
                if (step(line, 1)) target.focus();
              }}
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
