/** Marks the page while someone moves with the Tab key, so that styles.css can show a clear ring. */
export function watchTabKey(): void {
  const root = document.documentElement;
  // Capturing, so that no component can stop the event before it arrives here.
  addEventListener(
    'keydown',
    ({ key }) => {
      if (key === 'Tab') root.dataset.tabFocus = '';
    },
    true,
  );
  addEventListener('pointerdown', () => delete root.dataset.tabFocus, true);
}
