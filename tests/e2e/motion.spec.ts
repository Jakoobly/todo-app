import { expect, type Page, test } from '@playwright/test';
import {
  add,
  addSubtasks,
  expectNoViolations,
  openNewList,
  row,
  restingPosition,
} from './helpers.ts';

/** Nothing of an animation may stay behind and cover or lock the page. */
async function expectCleanPage(page: Page) {
  await expect(page.locator('[data-leaving]')).toHaveCount(0);
  await expect(page.locator('html[data-sheet], html[data-dragging]')).toHaveCount(0);
}

/** Moves one finger, because the mouse does not pull a sheet. */
async function pull(page: Page, from: { x: number; y: number }, distance: number) {
  const client = await page.context().newCDPSession(page);
  const send = (type: 'touchStart' | 'touchMove' | 'touchEnd', y?: number) =>
    client.send('Input.dispatchTouchEvent', {
      type,
      touchPoints: y === undefined ? [] : [{ x: from.x, y }],
    });
  await send('touchStart', from.y);
  for (let step = 1; step <= 10; step += 1) {
    await send('touchMove', from.y + (distance * step) / 10);
    await page.waitForTimeout(20);
  }
  await send('touchEnd');
}

/** Where the sheet is held: its title. */
async function grip(page: Page) {
  const title = page.getByRole('dialog').getByRole('heading', { name: 'Details' });
  const box = await title.boundingBox();
  if (!box) throw new Error('The sheet has no title');
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

test.describe('on a phone', () => {
  test.skip(({ isMobile }) => !isMobile, 'Only fingers pull a sheet');

  test('a sheet is pulled down to close it, but not by a small slip', async ({ page }) => {
    await openNewList(page);
    await add(page, 'Fenster putzen');
    await row(page, 'Fenster putzen').click();
    const sheet = page.getByRole('dialog', { name: 'Details' });
    await expect(sheet).toBeInViewport({ ratio: 1 });
    await page.waitForTimeout(500);
    const before = await sheet.boundingBox();

    await pull(page, await grip(page), 30);
    await expect(sheet).toBeVisible();
    await expect.poll(async () => (await sheet.boundingBox())?.y).toBe(before?.y);

    await pull(page, await grip(page), 350);
    await expect(sheet).toBeHidden();
    await expect(row(page, 'Fenster putzen')).toBeFocused();
    await expectCleanPage(page);
  });

  test('pulling asks before input is lost', async ({ page }) => {
    await openNewList(page);
    await add(page, 'Fenster putzen');
    await row(page, 'Fenster putzen').click();
    const sheet = page.getByRole('dialog', { name: 'Details' });
    await sheet.getByLabel('Titel').fill('Etwas anderes');
    await page.waitForTimeout(500);
    const before = await sheet.boundingBox();

    await pull(page, await grip(page), 350);
    const question = page.getByRole('dialog', { name: 'Änderungen verwerfen?' });
    await question.getByRole('button', { name: 'Weiter bearbeiten' }).click();
    await expect(sheet.getByLabel('Titel')).toHaveValue('Etwas anderes');
    await expect.poll(async () => (await sheet.boundingBox())?.y).toBe(before?.y);

    await pull(page, await grip(page), 350);
    await question.getByRole('button', { name: 'Verwerfen' }).click();
    await expect(sheet).toBeHidden();
    await expect(row(page, 'Fenster putzen')).toBeVisible();
    await expectCleanPage(page);
  });

  test('scrolling inside a sheet does not close it', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 600 });
    await openNewList(page);
    await add(page, 'Fenster putzen');
    await row(page, 'Fenster putzen').click();
    const sheet = page.getByRole('dialog', { name: 'Details' });
    await sheet.getByRole('button', { name: 'Datum' }).click();
    const content = sheet.locator('[data-sheet-content]');
    await content.evaluate((node) => node.scrollTo(0, 200));
    await page.waitForTimeout(500);

    await pull(page, { x: 195, y: 300 }, 150);
    await expect(sheet).toBeVisible();
    await expect.poll(() => content.evaluate((node) => node.scrollTop)).toBeLessThan(200);
  });

  test('the page behind a sheet keeps its place', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 500 });
    await openNewList(page);
    await add(page, 'Eins', 'Zwei', 'Drei', 'Vier', 'Fünf', 'Sechs', 'Sieben', 'Acht');
    await row(page, 'Acht').scrollIntoViewIfNeeded();
    const position = await restingPosition(page);
    expect(position).toBeGreaterThan(0);

    await row(page, 'Acht').click();
    await expect(page.locator('html[data-sheet]')).toHaveCount(1);
    await page.getByRole('dialog').getByRole('button', { name: 'Abbrechen' }).click();
    await expectCleanPage(page);
    expect(await page.evaluate(() => scrollY)).toBe(position);
  });
});

test('date and time are chosen from the calendar and the wheel', async ({ page }) => {
  await openNewList(page);
  await add(page, 'Zahnarzt');
  await row(page, 'Zahnarzt').click();
  const sheet = page.getByRole('dialog', { name: 'Details' });
  await sheet.getByRole('button', { name: 'Datum' }).click();
  await sheet.getByLabel('Datum', { exact: true }).fill('2035-01-31');
  const chosen = sheet.getByRole('button', { name: 'Mittwoch, 31. Januar 2035' });
  await expect(chosen).toHaveAttribute('aria-pressed', 'true');

  // The arrow keys lead into the next month.
  await chosen.focus();
  await page.keyboard.press('ArrowRight');
  const next = sheet.getByRole('button', { name: 'Donnerstag, 1. Februar 2035' });
  await expect(next).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await expect(sheet.getByLabel('Datum', { exact: true })).toHaveValue('2035-02-08');
  await sheet.getByRole('button', { name: 'Nächster Monat' }).click();
  await sheet.getByRole('button', { name: 'Freitag, 2. März 2035' }).click();

  await sheet.getByRole('button', { name: 'Uhrzeit', exact: true }).click();
  // Just looking at the wheel does not set a time.
  await expect(sheet.getByLabel('Beginn', { exact: true })).toHaveValue('');
  await sheet.getByLabel('Beginn', { exact: true }).fill('14:07');
  await page.waitForTimeout(600);
  await expect(sheet.getByLabel('Beginn', { exact: true })).toHaveValue('14:07');
  const hour = sheet.getByRole('spinbutton', { name: 'Stunde' });
  await expect(hour).toHaveAttribute('aria-valuenow', '14');
  await hour.press('ArrowDown');
  await expect(sheet.getByLabel('Beginn', { exact: true })).toHaveValue('15:05');
  await sheet.getByRole('spinbutton', { name: 'Minute' }).getByText('10', { exact: true }).click();
  await expect(sheet.getByLabel('Beginn', { exact: true })).toHaveValue('15:10');
  await expectNoViolations(page);

  await sheet.getByRole('button', { name: 'Sichern' }).click();
  await expect(row(page, 'Zahnarzt')).toContainText('2. März 2035, 15:10');
  await expectCleanPage(page);
});

test('turning the wheel sets the time', async ({ page, isMobile }) => {
  test.skip(isMobile, 'The mouse wheel stands for the finger here');
  await openNewList(page);
  await add(page, 'Zahnarzt');
  await row(page, 'Zahnarzt').click();
  const sheet = page.getByRole('dialog', { name: 'Details' });
  await sheet.getByRole('button', { name: 'Uhrzeit', exact: true }).click();
  await sheet.getByLabel('Beginn', { exact: true }).fill('08:00');
  await page.waitForTimeout(600);
  const hour = sheet.getByRole('spinbutton', { name: 'Stunde' });
  await hour.hover();
  // Scrolling past the wheel must not change the time.
  await page.mouse.wheel(0, 40);
  await page.waitForTimeout(600);
  await expect(sheet.getByLabel('Beginn', { exact: true })).toHaveValue('08:00');

  await hour.getByText('08').click();
  await page.mouse.wheel(0, 80);
  await expect(sheet.getByLabel('Beginn', { exact: true })).toHaveValue('10:00');

  // Opened again, the wheel stands where the time is.
  await sheet.getByRole('button', { name: 'Sichern' }).click();
  await expect(sheet).toBeHidden();
  await row(page, 'Zahnarzt').click();
  await sheet
    .getByRole('button', { name: /^Uhrzeit/ })
    .first()
    .click();
  await expect.poll(() => hour.evaluate((column) => column.scrollTop)).toBe(400);
});

test('a completed row says goodbye, and undo works in the middle of it', async ({ page }) => {
  await openNewList(page);
  await add(page, 'Eins', 'Zwei');
  const check = page.getByRole('button', { name: 'Eins abhaken' });
  await check.click();
  await expect(check).toHaveAttribute('data-checked');
  await page.getByRole('button', { name: 'Rückgängig' }).click();
  await page.waitForTimeout(1500);
  await expect(check).toBeVisible();
  await expect(check).not.toHaveAttribute('data-checked');
  expect((await row(page, 'Eins').boundingBox())?.height).toBeGreaterThanOrEqual(56);

  await check.click();
  await expect(check).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Zwei abhaken' })).toBeVisible();
});

test('a failed check turns back', async ({ page }) => {
  await openNewList(page);
  await add(page, 'Eins');
  await page.route('**/api/tasks/**', (route) => route.abort());
  const check = page.getByRole('button', { name: 'Eins abhaken' });
  await check.click();
  await expect(page.getByRole('status').getByText('Keine Verbindung')).toBeVisible();
  await expect(check).toBeVisible();
  await expect(check).not.toHaveAttribute('data-checked');
});

test('the ring counts the day', async ({ page }) => {
  let count = 2;
  await page.route('**/api/today/done*', (route) => route.fulfill({ json: { count } }));
  await openNewList(page);
  await add(page, 'Fenster putzen');
  const task = await page.evaluate(async () => {
    const id = location.pathname.split('/').at(-1);
    const tasks = await (await fetch(`/api/lists/${id}/tasks`)).json();
    return tasks[0];
  });
  let open = [task];
  await page.route('**/api/today?*', (route) => route.fulfill({ json: open }));
  await page.goto('/heute');
  await expect(page.getByText('2 von 3 für heute erledigt')).toBeAttached();
  await expectNoViolations(page);

  // With nothing left the words are enough, a full ring would only repeat them.
  open = [];
  await page.reload();
  await expect(page.getByText('Für heute ist nichts offen')).toBeVisible();
  await expect(page.getByText('Du hast heute 2 Aufgaben geschafft.')).toBeVisible();
  await expect(page.getByText('für heute erledigt')).toHaveCount(0);
  await expectNoViolations(page);

  count = 0;
  await page.reload();
  await expect(page.getByText('Aufgaben mit Datum erscheinen hier')).toBeVisible();
});

test('a reached goal is celebrated without standing in the way', async ({ page }) => {
  await openNewList(page);
  await add(page, 'Umzug');
  await row(page, 'Umzug').click();
  await page.getByRole('button', { name: 'Untertickets' }).click();
  await addSubtasks(page, 'Kisten packen');
  await page.getByRole('button', { name: 'Kisten packen abhaken' }).click();
  await page.getByRole('button', { name: 'Ziel abschließen' }).click();
  const moment = page.getByRole('status').filter({ hasText: 'Ziel geschafft' });
  await expect(moment).toContainText('Umzug');
  // A click goes through to the page.
  await page.getByRole('button', { name: 'Umzug wieder öffnen' }).click();
  await expect(moment).toHaveCount(0);
  await expectCleanPage(page);
});

test('works without motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await openNewList(page);
  await add(page, 'Eins');
  await row(page, 'Eins').click();
  await page.getByRole('button', { name: 'Abbrechen' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await page.getByRole('button', { name: 'Eins abhaken' }).click();
  await expect(page.getByRole('button', { name: 'Eins abhaken' })).toHaveCount(0);
  await expectCleanPage(page);
});

test('the check of a reached goal is drawn in one stroke', async ({ page }) => {
  await openNewList(page);
  await add(page, 'Umzug');
  await row(page, 'Umzug').click();
  await page.getByRole('button', { name: 'Untertickets' }).click();
  await addSubtasks(page, 'Kisten packen');
  await page.getByRole('button', { name: 'Kisten packen abhaken' }).click();
  await page.getByRole('button', { name: 'Ziel abschließen' }).click();
  await expect(page.locator('.check-drawn')).toBeVisible();

  // How much of each line is visible, from the start to the end of its animation.
  const strokes = await page.locator('.check-drawn > *').evaluateAll((lines) =>
    lines.map((line) => {
      const [animation] = line.getAnimations();
      const length = (line as SVGGeometryElement).getTotalLength();
      animation?.pause();
      return Array.from({ length: 21 }, (_, step) => {
        const { delay = 0, duration = 0 } = animation?.effect?.getTiming() ?? {};
        if (animation) animation.currentTime = (delay + Number(duration)) * (step / 20);
        const style = getComputedStyle(line);
        const [dash = 0, gap = dash] = style.strokeDasharray.split(',').map(Number.parseFloat);
        const offset = Number.parseFloat(style.strokeDashoffset);
        const points = Array.from({ length: 200 }, (__, index) => (index / 199) * length);
        return points.filter((point) => (point + offset) % (dash + gap) < dash).length / 200;
      });
    }),
  );
  expect(strokes).toHaveLength(2);
  for (const visible of strokes) {
    expect(visible[0]).toBe(0);
    expect(visible.at(-1)).toBe(1);
    expect(visible).toEqual(visible.toSorted((a, b) => a - b));
  }
});
