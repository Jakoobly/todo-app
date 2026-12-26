const moves = /^(Arrow|Page|Home$|End$)/;
// Here these keys move the cursor in the text and not the focus.
const textFields = 'textarea, input:not([type=checkbox], [type=radio], [type=file])';

const movesFocus = ({ key, target }: KeyboardEvent) =>
  key === 'Tab' || (moves.test(key) && target instanceof Element && !target.matches(textFields));

/**
 * Marks the page while someone moves with the keyboard, because styles.css shows the ring only then.
 * The browser alone would also draw it around the first button of a sheet opened with a click.
 */
export function watchTabKey(): void {
  const root = document.documentElement;
  // Capturing, so that no component can stop the event before it arrives here.
  addEventListener(
    'keydown',
    (event) => {
      if (movesFocus(event)) root.dataset.tabFocus = '';
    },
    true,
  );
  addEventListener('pointerdown', () => delete root.dataset.tabFocus, true);
}
