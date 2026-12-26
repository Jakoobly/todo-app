import { AxeBuilder } from '@axe-core/playwright';
import { expect, type Locator, type Page, test } from '@playwright/test';
import { settled } from './helpers.ts';

const pages = [
  '/heute',
  '/geplant',
  '/zugewiesen',
  '/markiert',
  '/suche',
  '/listen',
  '/erledigt',
  '/papierkorb',
  '/einstellungen',
  '/intern/bausteine',
  '/gibt-es-nicht',
];
const background = (page: Page) =>
  page.evaluate(() => getComputedStyle(document.body).backgroundColor);

for (const colorScheme of ['light', 'dark'] as const) {
  test(`has no detectable accessibility problems (${colorScheme})`, async ({ page }) => {
    await page.emulateMedia({ colorScheme });
    for (const path of pages) {
      await page.goto(path);
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      await settled(page);
      const { violations } = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
        .analyze();
      expect(violations, path).toEqual([]);
    }
  });
}

test('follows the system until a theme is chosen and remembers the choice', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' });
  await page.goto('/einstellungen');
  const light = await background(page);

  await page.emulateMedia({ colorScheme: 'dark' });
  const dark = 'rgb(17, 17, 19)';
  // The colors fade, so the final value arrives a moment later.
  await expect.poll(() => background(page)).toBe(dark);

  await page.getByText('Hell', { exact: true }).click();
  await expect.poll(() => background(page)).toBe(light);
  await page.reload();
  await expect(page.getByRole('radio', { name: 'Hell' })).toBeChecked();
  expect(await background(page)).toBe(light);

  await page.getByText('System', { exact: true }).click();
  await page.reload();
  expect(await background(page)).toBe(dark);
});

const left = async (element: Locator) => Math.round((await element.boundingBox())?.x ?? -1);

test('slides the selected field and fades the colors when the theme changes', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' });
  await page.goto('/einstellungen');
  const picker = page.getByRole('group', { name: 'Darstellung' });
  const thumb = picker.locator('.segmented-thumb');
  const optionLeft = (label: string) => left(picker.locator('label', { hasText: label }));
  expect(await left(thumb)).toBe(await optionLeft('System'));

  const running = await page.evaluate(() => {
    const dark = document.querySelector<HTMLInputElement>('input[name=theme][value=dark]');
    dark?.click();
    return new Promise<string[]>((resolve) =>
      requestAnimationFrame(() =>
        resolve(
          document
            .getAnimations()
            .map((animation) => (animation as CSSTransition).transitionProperty),
        ),
      ),
    );
  });
  expect(running).toEqual(expect.arrayContaining(['translate', '--canvas']));
  await expect.poll(() => left(thumb)).toBe(await optionLeft('Dunkel'));

  await page.emulateMedia({ colorScheme: 'light', reducedMotion: 'reduce' });
  const duration = await thumb.evaluate((node) => getComputedStyle(node).transitionDuration);
  expect(Number.parseFloat(duration)).toBeLessThan(0.001);
});

test('does not scroll sideways at 360px and keeps targets at least 44px high', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  for (const path of pages) {
    await page.goto(path);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await settled(page);
    const width = await page.evaluate(() => document.documentElement.scrollWidth);
    expect(width, path).toBeLessThanOrEqual(360);

    // An input inside a label is reached through the whole label, which is measured instead.
    const targets = page.locator(
      'main :is(a, button, input:not(label input), label:has(input)), nav a',
    );
    for (const target of await targets.filter({ visible: true }).all()) {
      const box = await target.boundingBox();
      expect(box?.height, `${path}: ${await target.textContent()}`).toBeGreaterThanOrEqual(44);
      expect(box?.width, `${path}: ${await target.textContent()}`).toBeGreaterThanOrEqual(44);
    }
  }
});

test('works with the keyboard alone', async ({ page }) => {
  await page.goto('/intern/bausteine');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: 'Zum Inhalt springen' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.locator('#inhalt')).toBeFocused();

  const open = page.getByRole('button', { name: 'Dialog öffnen' });
  await open.focus();
  await page.keyboard.press('Enter');
  const dialog = page.getByRole('dialog', { name: 'Liste löschen?' });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole('button', { name: 'Abbrechen' })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(open).toBeFocused();
});

test('opens task details as a sheet and shows fields only on demand', async ({ page }) => {
  await page.goto('/intern/bausteine');
  const task = page.getByRole('button', { name: 'Paket abholen' });
  await task.click();
  const sheet = page.getByRole('dialog', { name: 'Details' });
  await expect(sheet).toBeVisible();

  await expect(sheet.locator('input[type=time]')).toBeHidden();
  await sheet.getByRole('button', { name: /Uhrzeit/ }).click();
  await expect(sheet.locator('input[type=time]')).toBeVisible();

  await settled(page);
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations).toEqual([]);

  await sheet.getByRole('button', { name: 'Fertig' }).click();
  await expect(sheet).toBeHidden();
  await expect(task).toBeFocused();
});

test('places the sheet at the bottom of a phone and closes it from outside', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 760 });
  await page.goto('/intern/bausteine');
  await page.getByRole('button', { name: 'Blumen gießen' }).click();
  const sheet = page.getByRole('dialog', { name: 'Details' });
  await expect
    .poll(async () => {
      const box = await sheet.boundingBox();
      return box && Math.round(box.y + box.height);
    })
    .toBe(760);
  expect((await sheet.boundingBox())?.width).toBe(390);

  await page.mouse.click(195, 20);
  await expect(sheet).toBeHidden();
});

const ring = (element: Locator) =>
  element.evaluate((node) => {
    const { outlineStyle, outlineWidth, outlineOffset, outlineColor } = getComputedStyle(node);
    return `${outlineStyle} ${outlineWidth} ${outlineOffset} ${outlineColor}`;
  });

// Every ring lies exactly on the edge. The color fades in, so it is polled.
const expectRing = (element: Locator, color: string) =>
  expect.poll(() => ring(element)).toBe(`solid 2px -2px ${color}`);

for (const [colorScheme, soft, strong] of [
  ['light', 'rgb(84, 144, 210)', 'rgb(0, 102, 204)'],
  ['dark', 'rgb(81, 133, 192)', 'rgb(100, 172, 255)'],
] as const) {
  test(`marks a clicked field in soft blue and in strong blue after Tab (${colorScheme})`, async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme });
    const tabBackTo = async (element: Locator) => {
      await page.keyboard.press('Tab');
      await page.keyboard.press('Shift+Tab');
      await expect(element).toBeFocused();
    };

    await page.goto('/intern/bausteine');
    const field = page.getByLabel('Titel', { exact: true }).first();
    await field.click();
    await expectRing(field, soft);
    await tabBackTo(field);
    await expectRing(field, strong);
    await field.click();
    await expectRing(field, soft);

    const button = page.getByRole('button', { name: 'Dialog öffnen' });
    await button.focus();
    await tabBackTo(button);
    await expectRing(button, strong);

    // Here the visible box is not the input itself.
    for (const [path, label] of [
      ['/suche', 'Suchen'],
      ['/heute', 'Neue Aufgabe'],
    ] as const) {
      await page.goto(path);
      const input = page.getByLabel(label);
      const box = input.locator('..');
      await input.click();
      await expectRing(box, soft);
      await tabBackTo(input);
      await expectRing(box, strong);
    }
  });
}

test('shows no ring on a sheet opened without the keyboard', async ({ page }) => {
  await page.goto('/intern/bausteine');
  const open = page.getByRole('button', { name: 'Dialog öffnen' });
  const cancel = page.getByRole('dialog').getByRole('button', { name: 'Abbrechen' });
  // A click from a script leaves it to the browser to guess, and it guesses the keyboard.
  await open.evaluate((button: HTMLButtonElement) => button.click());
  await expect(cancel).toBeFocused();
  expect(await cancel.evaluate((button) => button.matches(':focus-visible'))).toBe(true);
  expect(await ring(cancel)).toContain('none');

  await page.keyboard.press('Escape');
  await expect(cancel).toBeHidden();
  expect(await ring(open)).toContain('none');

  await page.keyboard.press('Tab');
  await page.keyboard.press('Shift+Tab');
  await page.keyboard.press('Enter');
  await expect(cancel).toBeFocused();
  await expectRing(cancel, 'rgb(0, 102, 204)');
});

test('shows the ring when the arrow keys move the choice', async ({ page }) => {
  await page.goto('/einstellungen');
  const picker = page.getByRole('group', { name: 'Darstellung' });
  await picker.getByText('Hell', { exact: true }).click();
  const dark = picker.locator('label', { hasText: 'Dunkel' });
  expect(await ring(dark)).toContain('none');
  await page.keyboard.press('ArrowRight');
  await expect(picker.getByRole('radio', { name: 'Dunkel' })).toBeFocused();
  await expectRing(dark, 'rgb(100, 172, 255)');
});

test('puts the cursor into the only field of a sheet, except on phones', async ({ page }, info) => {
  await page.goto('/listen');
  await page.getByRole('button', { name: 'Neue Gruppe' }).click();
  const sheet = page.getByRole('dialog', { name: 'Neue Gruppe' });
  const first =
    info.project.name === 'mobile'
      ? sheet.getByRole('button', { name: 'Abbrechen' })
      : sheet.getByLabel('Name');
  await expect(first).toBeFocused();
  expect(await ring(sheet.getByRole('button', { name: 'Abbrechen' }))).toContain('none');
});
