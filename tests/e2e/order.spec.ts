import { expect, type Page, test } from '@playwright/test';
import { add, expectNoViolations, openNewList, row } from './helpers.ts';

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

  await menu(page, 'Aufgaben sortieren');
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
