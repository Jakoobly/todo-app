import { expect, type Locator, type Page, test } from '@playwright/test';
import {
  add,
  addSubtasks,
  expectNoViolations,
  openNewList,
  openPartner,
  row,
  settled,
  shareWith,
} from './helpers.ts';
import { partner } from './people.ts';

const menu = async (page: Page, entry: string) => {
  await page.getByRole('button', { name: 'Liste bearbeiten' }).click();
  await page.getByRole('button', { name: entry }).click();
};

async function addSection(page: Page, name: string) {
  await menu(page, 'Neuer Abschnitt');
  await page.getByRole('dialog').getByLabel('Name').fill(name);
  await page.getByRole('button', { name: 'Sichern' }).click();
  await expect(page.getByRole('region', { name })).toBeVisible();
}

/** Dragging needs no button, so this one only shows up for the keyboard. */
async function openOrder(page: Page) {
  const button = page.getByRole('button', { name: 'Aufgaben sortieren' });
  await button.focus();
  await expect(button).toBeInViewport();
  await page.keyboard.press('Enter');
}

const lines = (page: Page) => page.getByRole('dialog').getByRole('listitem');

/** Drags a line by its handle until it stands right below another one. */
async function drag(page: Page, title: string, below: string) {
  // Waits until the sheet has stopped sliding in.
  await lines(page).filter({ hasText: title }).hover();
  const [from, to] = await Promise.all(
    [title, below].map((text) => lines(page).filter({ hasText: text }).boundingBox()),
  );
  if (!from || !to) throw new Error('Line not visible');
  await page.mouse.move(from.x + 20, from.y + from.height / 2);
  await page.mouse.down();
  await page.mouse.move(from.x + 20, to.y + to.height - 4, { steps: 12 });
  await page.mouse.up();
}

test('tasks move between sections by dragging, by keyboard and in the details', async ({
  page,
}) => {
  await openNewList(page);
  await add(page, 'Äpfel', 'Brot', 'Saft');
  await addSection(page, 'Obst');
  await addSection(page, 'Getränke');
  const fruit = page.getByRole('region', { name: 'Obst' });
  const drinks = page.getByRole('region', { name: 'Getränke' });

  await openOrder(page);
  await expect(lines(page)).toHaveText(['Äpfel', 'Brot', 'Saft', 'Obst', 'Getränke']);
  await drag(page, 'Äpfel', 'Obst');
  await expect(lines(page)).toHaveText(['Brot', 'Saft', 'Obst', 'Äpfel', 'Getränke']);
  const down = page.getByRole('button', { name: 'Saft nach unten' });
  await down.focus();
  await page.keyboard.press('Enter');
  await page.keyboard.press('Enter');
  await page.keyboard.press('Enter');
  await expect(lines(page)).toHaveText(['Brot', 'Obst', 'Äpfel', 'Getränke', 'Saft']);
  await expectNoViolations(page);
  // A heading takes everything below it along.
  await drag(page, 'Getränke', 'Brot');
  await expect(lines(page)).toHaveText(['Brot', 'Getränke', 'Saft', 'Obst', 'Äpfel']);
  await page.getByRole('button', { name: 'Sichern' }).click();
  await expect(drinks).toContainText('Saft');
  await expect(fruit).toContainText('Äpfel');

  await row(page, 'Brot').click();
  await page.getByRole('button', { name: 'Abschnitt', exact: true }).click();
  await page.getByRole('combobox', { name: 'Abschnitt' }).selectOption('Obst');
  await page.getByRole('button', { name: 'Sichern' }).click();
  await expect(fruit).toContainText('Brot');

  await drinks.getByRole('button', { name: 'Neue Aufgabe in „Getränke“' }).click();
  await page.keyboard.type('Wasser');
  await page.keyboard.press('Enter');
  await expect(drinks).toContainText('Wasser');
  await expectNoViolations(page);

  await fruit.getByRole('button', { name: 'Abschnitt „Obst“ bearbeiten' }).click();
  await page.getByRole('button', { name: 'Abschnitt löschen' }).click();
  await expect(fruit).toBeHidden();
  await expect(row(page, 'Äpfel')).toBeVisible();
  await expect(row(page, 'Brot')).toBeVisible();
});

const rows = (page: Page) => page.getByRole('main').getByRole('listitem');

type Hand = Record<'down' | 'up', () => Promise<void>> & {
  move: (y: number) => Promise<void>;
};

/** A real finger where there is one, so that scrolling and holding behave as on a phone. */
async function handAt(page: Page, x: number, y: number, isMobile: boolean): Promise<Hand> {
  if (!isMobile) {
    await page.mouse.move(x, y);
    return {
      down: () => page.mouse.down(),
      move: (to) => page.mouse.move(x, to),
      up: () => page.mouse.up(),
    };
  }
  const session = await page.context().newCDPSession(page);
  const touch = async (type: 'touchStart' | 'touchMove' | 'touchEnd', to?: number) => {
    await session.send('Input.dispatchTouchEvent', {
      type,
      touchPoints: to === undefined ? [] : [{ x, y: to }],
    });
  };
  return {
    down: () => touch('touchStart', y),
    move: (to) => touch('touchMove', to),
    up: () => touch('touchEnd'),
  };
}

const boxOf = async (element: Locator) => {
  const box = await element.boundingBox();
  if (!box) throw new Error('Row not visible');
  return box;
};

type Pull = { title: string; onto: string; isMobile: boolean; release?: boolean };

/** Takes a row by its title and pulls it a little past the middle of another one. */
async function pull(page: Page, { title, onto, isMobile, release = true }: Pull) {
  await settled(page);
  const from = await boxOf(rows(page).filter({ hasText: title }));
  const to = await boxOf(page.getByRole('main').getByText(onto, { exact: true }).first());
  const start = from.y + from.height / 2;
  const middle = to.y + to.height / 2;
  const end = middle + (middle > start ? 14 : -14);
  const hand = await handAt(page, from.x + from.width / 2, start, isMobile);
  await hand.down();
  if (isMobile) await expect(page.locator('html[data-sorting]')).toBeAttached();
  for (let step = 1; step <= 10; step += 1) {
    // oxlint-disable-next-line no-await-in-loop -- a hand moves step by step
    await hand.move(start + ((end - start) * step) / 10);
  }
  await expect(page.locator('html[data-sorting]')).toBeAttached();
  if (release) await hand.up();
  return hand;
}

test('a row is taken and pulled to its new place', async ({ page, isMobile }) => {
  await openNewList(page);
  await add(page, 'Äpfel', 'Brot', 'Saft', 'Tee');
  await pull(page, { title: 'Äpfel', onto: 'Saft', isMobile });
  await expect(rows(page)).toHaveText(['Brot', 'Saft', 'Äpfel', 'Tee']);
  // Letting go does not open the details.
  await expect(page.getByRole('dialog')).toBeHidden();
  await pull(page, { title: 'Tee', onto: 'Brot', isMobile });
  await expect(rows(page)).toHaveText(['Tee', 'Brot', 'Saft', 'Äpfel']);
  await expect(page.locator('html[data-sorting], [data-lifted]')).toHaveCount(0);
  await page.reload();
  await expect(rows(page)).toHaveText(['Tee', 'Brot', 'Saft', 'Äpfel']);

  // A tap still opens the details.
  await row(page, 'Brot').click();
  await expect(page.getByRole('dialog')).toBeVisible();
});

test('a row can be pulled into another section, also an empty one', async ({ page, isMobile }) => {
  await openNewList(page);
  await add(page, 'Äpfel', 'Brot');
  await addSection(page, 'Obst');
  await addSection(page, 'Getränke');
  const fruit = page.getByRole('region', { name: 'Obst' });
  await pull(page, { title: 'Äpfel', onto: 'Obst', isMobile });
  await expect(fruit).toContainText('Äpfel');
  await page.reload();
  await expect(fruit).toContainText('Äpfel');
  await pull(page, { title: 'Äpfel', onto: 'Brot', isMobile });
  await expect(fruit).toContainText('Noch leer');
  await expect(rows(page)).toHaveText(['Äpfel', 'Brot']);

  await fruit.getByRole('button', { name: 'Abschnitt „Obst“ bearbeiten' }).click();
  await page.getByRole('button', { name: 'Abschnitte sortieren' }).click();
  await page.getByRole('button', { name: 'Obst nach unten' }).click();
  await page.getByRole('button', { name: 'Sichern' }).click();
  await expect(page.getByRole('main').getByRole('heading', { level: 2 })).toHaveText([
    'Getränke',
    'Obst',
  ]);
});

test('Escape puts a row back, and a failed save does too', async ({ page, isMobile }) => {
  await openNewList(page);
  await add(page, 'Äpfel', 'Brot', 'Saft');
  const hand = await pull(page, { title: 'Äpfel', onto: 'Saft', isMobile, release: false });
  await expect(rows(page)).toHaveText(['Brot', 'Saft', 'Äpfel']);
  await page.keyboard.press('Escape');
  await expect(rows(page)).toHaveText(['Äpfel', 'Brot', 'Saft']);
  await hand.up();
  await expect(page.getByRole('dialog')).toBeHidden();

  await page.route('**/tasks/order', (route) => route.abort());
  await pull(page, { title: 'Äpfel', onto: 'Saft', isMobile });
  await expect(page.getByRole('status').filter({ hasText: /\S/ })).toBeVisible();
  await expect(rows(page)).toHaveText(['Äpfel', 'Brot', 'Saft']);
});

test('a waiting task is pulled along', async ({ page, isMobile }) => {
  await openNewList(page);
  await add(page, 'Ort buchen', 'Einladen', 'Kuchen');
  await row(page, 'Einladen').click();
  await page.getByRole('button', { name: 'Erst nach' }).click();
  await page.getByRole('checkbox', { name: 'Ort buchen' }).check();
  await page.getByRole('button', { name: 'Sichern' }).click();
  await expect(page.getByRole('dialog')).toBeHidden();
  await pull(page, { title: 'Ort buchen', onto: 'Kuchen', isMobile });
  await expect(rows(page)).toHaveText(['Kuchen', 'Ort buchen', /Einladen.*Erst danach/]);
});

test('subtasks can be pulled too', async ({ page, isMobile }) => {
  await openNewList(page);
  await add(page, 'Fest');
  await row(page, 'Fest').click();
  await page.getByRole('button', { name: 'Untertickets' }).click();
  await addSubtasks(page, 'Ort', 'Essen', 'Musik');
  await pull(page, { title: 'Musik', onto: 'Ort', isMobile });
  await expect(rows(page)).toHaveText(['Musik', 'Ort', 'Essen']);
  await page.reload();
  await expect(rows(page)).toHaveText(['Musik', 'Ort', 'Essen']);
});

test('a finger that moves at once scrolls instead', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'only for fingers');
  await openNewList(page);
  await add(page, ...Array.from({ length: 14 }, (_, index) => `Aufgabe ${index + 10}`));
  // On phones the page still scrolls to the task that was added last.
  await page.reload();
  await expect(rows(page).last()).toBeVisible();
  await page.evaluate(() => scrollTo(0, 0));
  await settled(page);
  const box = await boxOf(rows(page).filter({ hasText: 'Aufgabe 15' }));
  const hand = await handAt(page, box.x + box.width / 2, box.y + 20, true);
  await hand.down();
  for (let step = 1; step <= 10; step += 1) {
    // oxlint-disable-next-line no-await-in-loop -- a hand moves step by step
    await hand.move(box.y + 20 - step * 20);
  }
  await hand.up();
  await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(80);
  await expect(rows(page).first()).toHaveText('Aufgabe 10');
});

test('the page scrolls along at the edge of the screen', async ({ page, isMobile }) => {
  await openNewList(page);
  await add(page, ...Array.from({ length: 16 }, (_, index) => `Aufgabe ${index + 10}`));
  // On phones the page still scrolls to the task that was added last.
  await page.reload();
  await expect(rows(page).last()).toBeVisible();
  await page.evaluate(() => scrollTo(0, 0));
  await settled(page);
  const box = await boxOf(rows(page).filter({ hasText: 'Aufgabe 10' }));
  const start = box.y + box.height / 2;
  const height = page.viewportSize()?.height ?? 0;
  const hand = await handAt(page, box.x + box.width / 2, start, isMobile);
  await hand.down();
  if (isMobile) await expect(page.locator('html[data-sorting]')).toBeAttached();
  await hand.move(start + 20);
  await hand.move(height - 10);
  await expect(rows(page).last()).toHaveText('Aufgabe 10');
  await hand.up();
  await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(80);
  await page.reload();
  await expect(rows(page).last()).toHaveText('Aufgabe 10');
});

test('people who can only view a list cannot move anything', async ({ page, browser, baseURL }) => {
  const list = await openNewList(page);
  await add(page, 'Äpfel', 'Brot');
  await shareWith(page, partner.name, 'Nur ansehen');
  const other = await openPartner(browser, baseURL);
  await other.goto('/listen');
  await other.getByRole('link', { name: list }).click();
  await expect(rows(other)).toHaveText([/Äpfel/, /Brot/]);
  await expect(other.locator('[data-sortable]')).toHaveCount(0);
  await expect(other.getByRole('button', { name: 'Aufgaben sortieren' })).toHaveCount(0);
  await other.context().close();
});

test('lists are put into groups that open and close', async ({ page }) => {
  const list = await openNewList(page);
  const name = `Gruppe ${list}`;
  const group = page.getByRole('region', { name });
  const link = page.getByRole('link', { name: list });

  await page.goto('/listen');
  await page.getByRole('button', { name: 'Neue Gruppe' }).click();
  await page.getByRole('dialog').getByLabel('Name').fill(name);
  await page.getByRole('button', { name: 'Sichern' }).click();
  await expect(group).toContainText('Noch leer');

  await link.click();
  await page.getByRole('button', { name: 'Liste bearbeiten' }).click();
  await page.getByLabel('Gruppe').selectOption(name);
  await page.getByRole('button', { name: 'Fertig' }).click();
  await page.goto('/listen');
  await expect(group.getByRole('link', { name: list })).toBeVisible();
  await expectNoViolations(page);

  await group.getByRole('button', { name, exact: true }).click();
  await expect(link).toBeHidden();
  await page.reload();
  await expect(group).toBeVisible();
  await expect(link).toBeHidden();

  await group.getByRole('button', { name: `Gruppe „${name}“ bearbeiten` }).click();
  await page.getByRole('button', { name: 'Gruppe löschen' }).click();
  await expect(group).toBeHidden();
  await expect(link).toBeVisible();
});
