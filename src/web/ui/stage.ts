let openSheets = 0;
let clearing: ReturnType<typeof setTimeout> | undefined;

/** 0 is the page as usual, 1 the page behind an open sheet. Follows the finger in between. */
export const setStage = (progress: number) =>
  document.documentElement.style.setProperty('--stage', String(progress));

/**
 * On phones the page steps back while a sheet is open, see .stage in styles.css. Sheets can lie on
 * top of each other, so only the first and the last one matter.
 */
export function enterStage() {
  openSheets += 1;
  if (openSheets > 1) return;
  clearTimeout(clearing);
  const root = document.documentElement;
  // Scaling and the round corners refer to the visible part of a page that may be scrolled.
  const below = Math.max(0, root.scrollHeight - scrollY - innerHeight);
  root.style.setProperty('--stage-top', `${scrollY}px`);
  root.style.setProperty('--stage-bottom', `${below}px`);
  setStage(0);
  root.dataset.sheet = '';
  // Without this, the browser would only see the end and jump there.
  root.getBoundingClientRect();
  setStage(1);
}

export function leaveStage() {
  openSheets -= 1;
  if (openSheets > 0) return;
  setStage(0);
  clearing = setTimeout(() => delete document.documentElement.dataset.sheet, 450);
}
