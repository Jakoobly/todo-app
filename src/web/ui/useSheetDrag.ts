import { type RefObject, useEffect, useEffectEvent } from 'react';
import { setStage } from './stage.ts';
import { isPhone } from './useModal.ts';

type Touching = { y: number; time: number; distance: number; dragging: boolean };

/** Far enough or a quick flick. */
export const closesSheet = (distance: number, ms: number, height: number) =>
  distance > height * 0.3 || (distance > 40 && distance / ms > 0.5);

/** On phones a sheet can be pulled down with the finger, from its header or when scrolled to the top. */
export function useSheetDrag(ref: RefObject<HTMLDialogElement | null>, onClose: () => void) {
  const close = useEffectEvent(onClose);

  useEffect(() => {
    const sheet = ref.current;
    if (!sheet) return undefined;
    let touching: Touching | undefined;

    const show = (shown: number) => {
      sheet.style.setProperty('--shown', String(shown));
      setStage(shown);
    };
    const letGo = () => {
      delete document.documentElement.dataset.dragging;
      sheet.style.removeProperty('--shown');
      sheet.style.removeProperty('translate');
      if (sheet.open) setStage(1);
    };

    const start = (event: TouchEvent) => {
      const [touch] = event.touches;
      const target = event.target instanceof Element ? event.target : null;
      // A dialog inside the sheet is a part of it for events, but not for the finger.
      const mine = target?.closest('dialog') === sheet && !target.closest('[data-own-scroll]');
      const content = target?.closest('[data-sheet-content]');
      const atTop = !content || content.scrollTop <= 0;
      if (event.touches.length !== 1 || !touch || !mine || !atTop || !isPhone()) {
        if (touching?.dragging) letGo();
        touching = undefined;
        return;
      }
      touching = { y: touch.clientY, time: event.timeStamp, distance: 0, dragging: false };
    };

    const move = (event: TouchEvent) => {
      const [touch] = event.touches;
      if (!touching || !touch) return;
      const distance = touch.clientY - touching.y;
      if (!touching.dragging) {
        if (distance === 0) return;
        // Upwards is scrolling, and a scroll that already began cannot be taken over.
        if (distance < 0 || !event.cancelable) {
          touching = undefined;
          return;
        }
        touching.dragging = true;
        document.documentElement.dataset.dragging = '';
      }
      event.preventDefault();
      touching.distance = Math.max(0, distance);
      sheet.style.translate = `0 ${touching.distance}px`;
      show(Math.max(0, 1 - touching.distance / sheet.offsetHeight));
    };

    const end = (event: TouchEvent) => {
      const last = touching;
      touching = undefined;
      if (!last?.dragging) return;
      const closes = closesSheet(last.distance, event.timeStamp - last.time, sheet.offsetHeight);
      if (closes && event.type === 'touchend') close();
      // The owner may have asked about unsaved input instead of closing. Then the sheet slides back.
      requestAnimationFrame(letGo);
    };

    sheet.addEventListener('touchstart', start, { passive: true });
    sheet.addEventListener('touchmove', move, { passive: false });
    sheet.addEventListener('touchend', end);
    sheet.addEventListener('touchcancel', end);
    return () => {
      delete document.documentElement.dataset.dragging;
      sheet.removeEventListener('touchstart', start);
      sheet.removeEventListener('touchmove', move);
      sheet.removeEventListener('touchend', end);
      sheet.removeEventListener('touchcancel', end);
    };
  }, [ref]);
}
