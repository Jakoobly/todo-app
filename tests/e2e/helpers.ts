import { AxeBuilder } from '@axe-core/playwright';
import { type Browser, devices, expect, type Page } from '@playwright/test';

/** While something fades in, its text has less contrast than in the end. */
export const settled = (page: Page) =>
  page.evaluate(async () => {
    const ending = document
      .getAnimations()
      .filter((animation) => animation.effect?.getComputedTiming().endTime !== Infinity);
    await Promise.allSettled(ending.map(({ finished }) => finished));
  });

/** Where the page is once it has stopped scrolling. It glides to a task that was just added. */
export const restingPosition = (page: Page) =>
  page.evaluate(async () => {
    let position = scrollY;
    let since = performance.now();
    while (performance.now() - since < 200) {
      await new Promise(requestAnimationFrame);
      if (scrollY !== position) since = performance.now();
      position = scrollY;
    }
    return position;
  });

export const expectNoViolations = async (page: Page) => {
  await settled(page);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
};

/** All tests share one account, so each works in a list of its own. */
export async function openNewList(page: Page) {
  const name = `Test ${crypto.randomUUID().slice(0, 8)}`;
  await page.goto('/listen');
  await page.getByRole('button', { name: 'Neue Liste' }).click();
  await page.getByRole('dialog').getByLabel('Name').fill(name);
  await page.getByRole('button', { name: 'Sichern' }).click();
  await page.getByRole('link', { name }).click();
  await expect(page.getByRole('heading', { name })).toBeVisible();
  // The bar may still be on its way back, because the page before was scrolled to the link.
  await settled(page);
  return name;
}

async function addTo(page: Page, label: string, titles: string[]) {
  const field = page.getByLabel(label);
  for (const title of titles) {
    await field.fill(title);
    await field.press('Enter');
    await expect(page.getByRole('button', { name: `${title} abhaken` })).toBeVisible();
    await expect(field).toHaveValue('');
  }
}

export const add = (page: Page, ...titles: string[]) => addTo(page, 'Neue Aufgabe', titles);
export const addSubtasks = (page: Page, ...titles: string[]) =>
  addTo(page, 'Neues Unterticket', titles);

export const row = (page: Page, title: string) =>
  page.getByRole('listitem').filter({ hasText: title }).getByRole('button').last();

/** The phone of the second person. */
export async function openPartner(browser: Browser, baseURL: string | undefined) {
  const context = await browser.newContext({
    ...devices['Pixel 7'],
    baseURL: baseURL ?? '',
    locale: 'de-DE',
    storageState: 'test-results/partner.json',
  });
  return context.newPage();
}

/** Shares the open list with the second person. */
export async function shareWith(page: Page, name: string, right: 'Bearbeiten' | 'Nur ansehen') {
  await page.getByRole('button', { name: 'Liste bearbeiten' }).click();
  await page.getByRole('button', { name: 'Teilen' }).click();
  const sheet = page.getByRole('dialog', { name: 'Teilen' });
  await sheet.getByRole('button', { name: 'Person hinzufügen' }).click();
  await sheet.getByLabel('Person', { exact: true }).selectOption(name);
  await sheet.getByRole('group', { name: 'Darf' }).getByText(right).click();
  await sheet.getByRole('button', { name: 'Hinzufügen', exact: true }).click();
  await expect(sheet.getByLabel(`Rechte von ${name}`)).toBeVisible();
  await expectNoViolations(page);
  await sheet.getByRole('button', { name: 'Fertig' }).click();
}
