import { play } from './motion.ts';

const exitTime = 300;

/** A copy shows what was typed only if it is told, because that is no part of the HTML. */
function copyInput(from: Element, to: Element) {
  const copies = to.querySelectorAll('input, textarea, select');
  from.querySelectorAll('input, textarea, select').forEach((field, index) => {
    const copy = copies[index];
    if (field instanceof HTMLTextAreaElement && copy instanceof HTMLTextAreaElement) {
      copy.value = field.value;
    } else if (field instanceof HTMLSelectElement && copy instanceof HTMLSelectElement) {
      copy.value = field.value;
    } else if (field instanceof HTMLInputElement && copy instanceof HTMLInputElement) {
      if (field.type !== 'file') copy.value = field.value;
      copy.checked = field.checked;
    }
  });
}

/** A lifeless picture of an element in its place, out of reach for clicks, focus and readers. */
function pictureOf(element: HTMLElement): HTMLElement {
  const { left, top, width, height } = element.getBoundingClientRect();
  const picture = document.createElement('div');
  picture.className = element.className;
  picture.append(...element.cloneNode(true).childNodes);
  copyInput(element, picture);
  for (const node of picture.querySelectorAll('[id], [name]')) {
    node.removeAttribute('id');
    node.removeAttribute('name');
  }
  Object.assign(picture.style, {
    position: 'fixed',
    inset: 'auto',
    left: `${left}px`,
    top: `${top}px`,
    width: `${width}px`,
    height: `${height}px`,
    maxWidth: 'none',
    maxHeight: 'none',
    margin: '0',
    translate: 'none',
    scale: 'none',
    transition: 'none',
    zIndex: '1',
  });
  return picture;
}

/**
 * React removes a closed dialog or message at once. This lets a picture of it leave, so that
 * nothing has to wait for the animation: the page is usable right away.
 */
export function leaveBehind(element: HTMLElement, frames: PropertyIndexedKeyframes, dim = 0) {
  const layer = document.createElement('div');
  layer.setAttribute('aria-hidden', 'true');
  layer.inert = true;
  layer.dataset.leaving = '';
  Object.assign(layer.style, {
    position: 'fixed',
    inset: '0',
    zIndex: '50',
    overflow: 'hidden',
    pointerEvents: 'none',
  });
  const picture = pictureOf(element);
  if (dim > 0) {
    const scrim = document.createElement('div');
    Object.assign(scrim.style, { position: 'absolute', inset: '0', background: '#000' });
    layer.append(scrim);
    play(scrim, { opacity: [dim, 0] }, exitTime);
  }
  layer.append(picture);
  document.body.append(layer);
  play(picture, frames, exitTime);
  setTimeout(() => layer.remove(), exitTime);
}
