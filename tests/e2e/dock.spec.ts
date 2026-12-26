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
    await expect(page.getByLabel('Neue Aufgabe für heute')).toBeVisible();
    expect(await boxAround(page.getByLabel('Neue Aufgabe für heute'))).toEqual(place);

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
    await add(page, ...titles(14));
    const field = page.getByLabel('Neue Aufgabe');
    await field.blur();
    const place = await boxAround(field);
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
