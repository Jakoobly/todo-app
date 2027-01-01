import { expect, type Locator, type Page, test } from '@playwright/test';
import { add, addSubtasks, expectNoViolations, openNewList, row, settled } from './helpers.ts';

const titles = (count: number) => Array.from({ length: count }, (_, at) => `Aufgabe ${at + 10}`);
const tabBar = (page: Page) => page.getByRole('navigation', { name: 'Hauptnavigation' });

const boxOf = async (element: Locator) => {
  const box = await element.boundingBox();
  if (!box) throw new Error('Not visible');
  return { ...box, bottom: box.y + box.height };
};

/** The visible box around the field. */
const boxAround = (field: Locator) => boxOf(field.locator('..'));

/** Lays a keyboard over the page the way phones do: only the visual viewport gets smaller. */
const setKeyboard = (page: Page, height: number, scrolled = 0) =>
  page.evaluate(
    ([covered = 0, offset = 0]) => {
      const view = window.visualViewport;
      if (!view) throw new Error('No visual viewport');
      Object.defineProperty(view, 'height', {
        configurable: true,
        value: document.documentElement.clientHeight - covered,
      });
      Object.defineProperty(view, 'offsetTop', { configurable: true, value: offset });
      view.dispatchEvent(new Event('resize'));
    },
    [height, scrolled],
  );

test.describe('on phones', () => {
  test.skip(({ isMobile }) => !isMobile, 'only for phones');

  test('the field stays above the navigation, on empty and on long pages', async ({ page }) => {
    await openNewList(page);
    const field = page.getByLabel('Neue Aufgabe');
    const place = await boxAround(field);
    const bar = await boxOf(tabBar(page));
    expect(place.bottom).toBeLessThan(bar.y);
    expect(bar.y - place.bottom).toBeLessThan(16);
    await expectNoViolations(page);

    await add(page, ...titles(14));
    expect(await boxAround(field)).toEqual(place);
    await page.evaluate(() => scrollTo(0, 0));
    await settled(page);
    expect(await boxAround(field)).toEqual(place);

    // The last task can be scrolled free of it.
    await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));
    await expect
      .poll(async () => (await boxOf(row(page, 'Aufgabe 23'))).bottom)
      .toBeLessThan(place.y);
    await expectNoViolations(page);
  });

  test('"Today" and goals keep the field in the same place', async ({ page }) => {
    await openNewList(page);
    const place = await boxAround(page.getByLabel('Neue Aufgabe'));
    await add(page, 'Fest');
    await row(page, 'Fest').click();
    await page.getByRole('button', { name: 'Untertickets' }).click();
    await addSubtasks(page, 'Ort');
    expect(await boxAround(page.getByLabel('Neues Unterticket'))).toEqual(place);
    await page.getByRole('link', { name: 'Heute' }).click();
    await expect(page.getByLabel('Neue Aufgabe')).toBeVisible();
    expect(await boxAround(page.getByLabel('Neue Aufgabe'))).toEqual(place);

    // Other pages get the space back.
    await page.getByRole('link', { name: 'Geplant' }).click();
    await expect(page.getByLabel('Neue Aufgabe')).toHaveCount(0);
    await expect
      .poll(() =>
        page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--dock')),
      )
      .toBe('0px');
  });

  test('the field moves above the keyboard and back', async ({ page }) => {
    await openNewList(page);
    const field = page.getByLabel('Neue Aufgabe');
    const place = await boxAround(field);
    await add(page, ...titles(14));
    await field.blur();
    const height = page.viewportSize()?.height ?? 0;

    await field.click();
    await setKeyboard(page, 300);
    const gap = async () => height - 300 - (await boxAround(field)).bottom;
    await expect.poll(gap).toBeCloseTo(8, 0);

    // Phones may also push the page up a little on their own.
    await setKeyboard(page, 300, 120);
    await expect.poll(async () => (await gap()) + 120).toBeCloseTo(8, 0);
    await setKeyboard(page, 300);

    // A new task shows up above the field and not behind it.
    await add(page, 'Ganz neu');
    await expect(field).toBeFocused();
    await expect
      .poll(async () => (await boxAround(field)).y - (await boxOf(row(page, 'Ganz neu'))).bottom)
      .toBeGreaterThan(0);

    await setKeyboard(page, 0);
    await expect.poll(() => boxAround(field)).toEqual(place);
  });

  test('the keyboard of another field leaves it alone', async ({ page }) => {
    await openNewList(page);
    const field = page.getByLabel('Neue Aufgabe');
    const place = await boxAround(field);
    await page.getByRole('button', { name: 'Liste bearbeiten' }).click();
    await page.getByRole('button', { name: 'Umbenennen' }).click();
    await setKeyboard(page, 300);
    await expect.poll(() => boxAround(field)).toEqual(place);
  });

  test('errors and messages stay readable above the field', async ({ page }) => {
    await openNewList(page);
    await add(page, 'Müll');
    const field = page.getByLabel('Neue Aufgabe');
    await page.getByRole('button', { name: 'Müll abhaken' }).click();
    const toast = page.getByRole('button', { name: 'Rückgängig' });
    await expect(toast).toBeVisible();
    await settled(page);
    expect((await boxOf(toast)).bottom).toBeLessThan((await boxAround(field)).y);

    await page.route('**/api/tasks**', (route) => route.abort());
    await field.fill('Wichtiger Gedanke');
    await field.press('Enter');
    const alert = page.getByRole('alert');
    await expect(alert).toBeVisible();
    expect((await boxOf(alert)).bottom).toBeLessThan((await boxAround(field)).y);
  });

  test('turning the phone keeps the text', async ({ page }) => {
    await openNewList(page);
    const field = page.getByLabel('Neue Aufgabe');
    await field.fill('Halb getippt');
    await page.setViewportSize({ width: 915, height: 412 });
    await expect(page.getByRole('main').getByLabel('Neue Aufgabe')).toHaveValue('Halb getippt');
    await page.setViewportSize({ width: 412, height: 839 });
    await expect(page.getByRole('main').getByLabel('Neue Aufgabe')).toHaveCount(0);
    await expect(field).toHaveValue('Halb getippt');
  });

  test('the bar leaves on the way down, and the field takes its place', async ({ page }) => {
    await openNewList(page);
    await add(page, ...titles(20));
    const path = new URL(page.url()).pathname;
    await page.reload();
    await expect(row(page, 'Aufgabe 29')).toBeVisible();
    await settled(page);
    const field = page.getByLabel('Neue Aufgabe');
    const height = page.viewportSize()?.height ?? 0;
    const place = await boxAround(field);
    const bar = await boxOf(tabBar(page));
    const scroll = (by: number) => page.evaluate((top) => scrollBy(0, top), by);
    const expectAway = async () => {
      await expect.poll(async () => (await boxOf(tabBar(page))).y).toBeGreaterThanOrEqual(height);
      await expect.poll(async () => (await boxAround(field)).bottom).toBeCloseTo(bar.bottom, 0);
    };
    const expectBack = async () => {
      await expect.poll(() => boxOf(tabBar(page))).toEqual(bar);
      await expect.poll(() => boxAround(field)).toEqual(place);
    };

    await scroll(200);
    await expectAway();
    await expectNoViolations(page);
    await scroll(-40);
    await expectBack();

    // The keyboard of a computer reaches the bar, which then shows itself.
    await scroll(200);
    await expectAway();
    await page.getByRole('link', { name: 'Geplant' }).focus();
    await expectBack();
    await page.evaluate(() => (document.activeElement as HTMLElement).blur());

    // Typing brings everything to its usual place above the keyboard.
    await scroll(100);
    await expectAway();
    await field.click();
    await setKeyboard(page, 300);
    await expect.poll(async () => height - 300 - (await boxAround(field)).bottom).toBeCloseTo(8, 0);
    await setKeyboard(page, 0);
    await field.blur();
    await expectBack();

    // Every page begins with the bar, also one from the history that is scrolled already.
    await scroll(60);
    await expectAway();
    const position = await page.evaluate(() => scrollY);
    // As a screen reader does it, which also reaches what is outside of the screen.
    const lists = tabBar(page).getByRole('link', { name: 'Listen' });
    await lists.dispatchEvent('click');
    await expect(page.getByRole('heading', { name: 'Listen', level: 1 })).toBeVisible();
    await expect.poll(() => boxOf(tabBar(page))).toEqual(bar);
    await page.goBack();
    await expect(page).toHaveURL(path);
    await expect.poll(() => page.evaluate(() => scrollY)).toBe(position);
    await page.waitForTimeout(300);
    await expectBack();
  });

  test('messages move down together with the field', async ({ page }) => {
    await openNewList(page);
    await add(page, ...titles(20));
    await page.reload();
    await page.getByRole('button', { name: 'Aufgabe 10 abhaken' }).click();
    const toast = page.getByRole('button', { name: 'Rückgängig' });
    await expect(toast).toBeVisible();
    await settled(page);
    const before = await boxOf(toast);
    await page.evaluate(() => scrollBy(0, 200));
    // The completed row above folds away meanwhile. That moves the page, but is no scrolling up.
    await expect(page.getByRole('main').getByRole('listitem')).toHaveCount(19);
    await settled(page);
    await expect.poll(async () => (await boxOf(toast)).y).toBeCloseTo(before.y + 66, 0);
    const field = await boxAround(page.getByLabel('Neue Aufgabe'));
    expect((await boxOf(toast)).bottom).toBeLessThan(field.y);
  });

  test('the bar has three symbols, and the lists lead to everything else', async ({ page }) => {
    await page.goto('/listen');
    const links = tabBar(page).getByRole('link');
    await expect(links).toHaveCount(3);
    for (const [index, name] of ['Heute', 'Geplant', 'Listen'].entries()) {
      await expect(links.nth(index)).toHaveAccessibleName(name);
      await expect(links.nth(index)).toHaveText('');
    }
    for (const name of ['Mir zugewiesen', 'Markiert', 'Erledigt', 'Papierkorb', 'Einstellungen']) {
      await page.getByRole('main').getByRole('link', { name }).click();
      await expect(page.getByRole('heading', { name, level: 1 })).toBeVisible();
      await expect(links.nth(2)).toHaveAttribute('aria-current', 'true');
      await links.nth(2).click();
      await expect(page.getByRole('heading', { name: 'Listen', level: 1 })).toBeVisible();
    }
  });

  test('a finger pulls the selection along the bar', async ({ page }) => {
    await page.goto('/heute');
    await settled(page);
    const bar = await boxOf(tabBar(page).getByRole('list'));
    const thumb = tabBar(page).locator('.glide');
    const at = (index: number) => bar.x + (bar.width * (index + 0.5)) / 3;
    const session = await page.context().newCDPSession(page);
    const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', x?: number) =>
      session.send('Input.dispatchTouchEvent', {
        type,
        touchPoints: x === undefined ? [] : [{ x, y: bar.y + bar.height / 2 }],
      });
    const middle = async () => {
      const box = await boxOf(thumb);
      return box.x + box.width / 2;
    };
    const swipe = async (from: number, to: number) => {
      await touch('touchStart', at(from));
      for (let step = 1; step <= 10; step += 1) {
        // oxlint-disable-next-line no-await-in-loop -- a finger moves step by step
        await touch('touchMove', at(from + ((to - from) * step) / 10));
      }
    };

    // The selection follows, and the page only changes when the finger lets go.
    await swipe(0, 1.4);
    await expect.poll(async () => Math.abs((await middle()) - at(1.4))).toBeLessThan(4);
    await expect(page).toHaveURL('/heute');
    await touch('touchEnd');
    await expect(page).toHaveURL('/geplant');
    await expect.poll(async () => Math.abs((await middle()) - at(1))).toBeLessThan(4);

    await swipe(1, 2);
    await touch('touchEnd');
    await expect(page).toHaveURL('/listen');
    // Back where it began, nothing happens.
    await swipe(2, 1.8);
    await touch('touchEnd');
    await settled(page);
    await expect(page).toHaveURL('/listen');
    expect(Math.abs((await middle()) - at(2))).toBeLessThan(4);

    // A tap still works afterwards, and so does the keyboard.
    await tabBar(page).getByRole('link', { name: 'Heute' }).tap();
    await expect(page).toHaveURL('/heute');
    await swipe(0, 1);
    await touch('touchEnd');
    await expect(page).toHaveURL('/geplant');
    // The selection follows a tap back to the page where the swipe began.
    await expect.poll(async () => Math.abs((await middle()) - at(1))).toBeLessThan(4);
    await tabBar(page).getByRole('link', { name: 'Heute' }).tap();
    await expect(page).toHaveURL('/heute');
    await expect.poll(async () => Math.abs((await middle()) - at(0))).toBeLessThan(4);
    await tabBar(page).getByRole('link', { name: 'Listen' }).press('Enter');
    await expect(page).toHaveURL('/listen');
  });

  test('searching takes the place of the lists until the field is empty', async ({ page }) => {
    const list = await openNewList(page);
    const title = `Lampe ${list}`;
    await add(page, title);
    await page.goto('/listen');
    const link = page.getByRole('main').getByRole('link', { name: list });
    await expect(link).toBeVisible();
    await expect(page.getByLabel('Auch Erledigtes')).toHaveCount(0);
    await page.getByLabel('Suchen').fill(title);
    await expect(row(page, title)).toBeVisible();
    await expect(link).toHaveCount(0);
    await expect(page.getByLabel('Auch Erledigtes')).toBeVisible();
    await expectNoViolations(page);
    await page.getByLabel('Suchen').fill('');
    await expect(link).toBeVisible();
    await expect(row(page, title)).toHaveCount(0);
  });
});

test('on larger screens the field stays below the tasks', async ({ page, isMobile }) => {
  test.skip(isMobile, 'only for larger screens');
  await openNewList(page);
  await add(page, 'Äpfel', 'Brot');
  await settled(page);
  const field = page.getByRole('main').getByLabel('Neue Aufgabe');
  const gap = (await boxAround(field)).y - (await boxOf(row(page, 'Brot'))).bottom;
  expect(gap).toBeGreaterThan(0);
  expect(gap).toBeLessThan(24);
});
