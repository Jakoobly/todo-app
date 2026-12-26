import { expect, type Page, test } from '@playwright/test';
import { add, openNewList, row } from './helpers.ts';

type Frame = { path: string; moving: string[] };

/**
 * Goes back like the swipe from the edge does, and notes for every painted frame what still moves
 * by itself. The phone has already shown the page sliding in at that point.
 */
async function framesAfterBack(page: Page, delta = -1): Promise<Frame[]> {
  return page.evaluate(async (steps) => {
    const frames: { path: string; moving: string[] }[] = [];
    const note = () => {
      const moving = document.getAnimations().flatMap((animation) => {
        const { effect } = animation;
        // Whatever loads may keep turning, that is no change of the page.
        if (!(effect instanceof KeyframeEffect) || effect.getTiming().iterations === Infinity) {
          return [];
        }
        // Finished ones only hold their last frame.
        if (animation.playState === 'finished') return [];
        return [`${effect.target?.tagName} ${effect.target?.getAttribute('class')}`];
      });
      frames.push({ path: location.pathname, moving });
    };
    history.go(steps);
    await new Promise((resolve) => addEventListener('popstate', resolve, { once: true }));
    const start = performance.now();
    // The timeout runs after all callbacks of this frame, so it sees what was painted.
    while (performance.now() - start < 400) {
      await new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve)));
      note();
    }
    return frames;
  }, delta);
}

function expectStill(frames: Frame[], path: string) {
  expect(frames.length).toBeGreaterThan(5);
  expect(frames.at(-1)?.path).toBe(path);
  expect(frames.flatMap(({ moving }) => moving)).toEqual([]);
}

test('going back shows the page at once instead of sliding it in again', async ({ page }) => {
  await openNewList(page);
  await page.waitForTimeout(600);
  expectStill(await framesAfterBack(page), '/listen');
});

test('going back does not move the selected entry again', async ({ page }) => {
  await page.goto('/heute');
  await page.getByRole('link', { name: 'Listen', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Listen', level: 1 })).toBeVisible();
  await page.waitForTimeout(700);
  expectStill(await framesAfterBack(page), '/heute');
});

test('links still slide the next page in', async ({ page }) => {
  await page.goto('/heute');
  const slidIn = page.evaluate(
    () =>
      new Promise<string>((resolve) => {
        addEventListener('animationend', ({ animationName }) => {
          // The first page may still be sliding in as well.
          if (location.pathname === '/listen') resolve(animationName);
        });
      }),
  );
  await page.getByRole('link', { name: 'Listen', exact: true }).click();
  expect(await slidIn).toBe('arrive');
});

test.describe('on a phone', () => {
  test.skip(({ isMobile }) => !isMobile, 'The bar and the sheet from below only exist there');

  test('swiping back and forward between the entries of the bar stays still', async ({ page }) => {
    await page.route('**/api/today/done*', (route) => route.fulfill({ json: { count: 0 } }));
    await page.goto('/heute');
    for (const name of ['Geplant', 'Listen']) {
      await page.getByRole('link', { name, exact: true }).click();
      await expect(page.getByRole('heading', { name, level: 1 })).toBeVisible();
      await page.waitForTimeout(700);
    }
    expectStill(await framesAfterBack(page), '/geplant');
    expectStill(await framesAfterBack(page), '/heute');
    expectStill(await framesAfterBack(page, 1), '/geplant');
    expectStill(await framesAfterBack(page, 1), '/listen');
  });

  test('going back to a scrolled page keeps its title in the bar', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 500 });
    const name = await openNewList(page);
    await add(page, 'Eins', 'Zwei', 'Drei', 'Vier', 'Fünf', 'Sechs', 'Sieben', 'Acht');
    const path = new URL(page.url()).pathname;
    await row(page, 'Acht').scrollIntoViewIfNeeded();
    const bar = page.locator(`.page-bar[data-title="${name}"]`);
    await expect(bar).toHaveCSS('opacity', '1');
    const position = await page.evaluate(() => scrollY);

    await page.getByRole('link', { name: 'Geplant' }).click();
    await expect(page.getByRole('heading', { name: 'Geplant', level: 1 })).toBeVisible();
    await page.waitForTimeout(700);
    expectStill(await framesAfterBack(page), path);
    await expect(bar).toHaveCSS('opacity', '1');
    expect(await page.evaluate(() => scrollY)).toBe(position);
  });

  test('a page that slides in from the side does not widen the screen', async ({ page }) => {
    await openNewList(page);
    const path = new URL(page.url()).pathname;
    await page.getByRole('link', { name: 'Listen', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Listen', level: 1 })).toBeVisible();
    await page.waitForTimeout(600);

    // Phones zoom out for a page that is too wide, and the bar at the bottom jumps.
    const sizes = await page.evaluate(async (to) => {
      const seen = [`${innerWidth}x${innerHeight}`];
      document.querySelector<HTMLElement>(`a[href="${to}"]`)?.click();
      const start = performance.now();
      while (performance.now() - start < 500) {
        await new Promise(requestAnimationFrame);
        seen.push(`${innerWidth}x${innerHeight}`);
      }
      return [...new Set(seen)];
    }, path);
    expect(new URL(page.url()).pathname).toBe(path);
    expect(sizes).toHaveLength(1);
  });

  test('going back with an open sheet leaves nothing behind', async ({ page }) => {
    await openNewList(page);
    await add(page, 'Fenster putzen');
    await row(page, 'Fenster putzen').click();
    await expect(page.getByRole('dialog', { name: 'Details' })).toBeInViewport({ ratio: 1 });
    await page.waitForTimeout(600);

    expectStill(await framesAfterBack(page), '/listen');
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(page.locator('[data-leaving], html[data-sheet]')).toHaveCount(0);
  });
});
