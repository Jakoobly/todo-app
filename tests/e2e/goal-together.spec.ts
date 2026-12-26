import { expect, type Page, test } from '@playwright/test';
import {
  add,
  addSubtasks,
  expectNoViolations,
  openNewList,
  openPartner,
  row,
  shareWith,
} from './helpers.ts';
import { partner } from './people.ts';

const check = (page: Page, title: string) =>
  page.getByRole('button', { name: `${title} abhaken` }).click();
const save = (page: Page) => page.getByRole('button', { name: 'Sichern' }).click();

test('two people reach a goal together, from the first idea to the archive', async ({
  page,
  browser,
  baseURL,
}, { project }) => {
  // The archive is shared by all tests, so the name has to be unique there.
  const goal = `Gartenfest ${project.name}`;
  const place = `Ort buchen ${project.name}`;
  const list = await openNewList(page);
  await shareWith(page, partner.name, 'Bearbeiten');
  await add(page, goal);
  await row(page, goal).click();
  await page.getByRole('button', { name: 'Untertickets' }).click();
  await addSubtasks(page, place, 'Einladungen verschicken', 'Getränke kaufen');
  await row(page, place).click();
  await page.getByRole('button', { name: 'Zuständig' }).click();
  await page.getByRole('combobox', { name: 'Zuständig' }).selectOption(partner.name);
  await save(page);
  await row(page, 'Einladungen').click();
  await page.getByRole('button', { name: 'Erst nach' }).click();
  await page.getByRole('checkbox', { name: place }).check();
  await save(page);
  await expect(page.getByRole('button', { name: `Erst nach „${place}“` })).toBeVisible();

  const other = await openPartner(browser, baseURL);
  await other.goto('/zugewiesen');
  await row(other, place).click();
  await other.getByRole('button', { name: `Ziel ${goal}` }).click();
  await expect(other.getByRole('heading', { name: goal })).toBeVisible();
  await other.goto('/listen');
  await other.getByRole('link', { name: list }).click();
  await other.getByRole('link', { name: goal }).click();
  await expect(other.getByText('0 von 3 erledigt')).toBeVisible();
  await check(other, 'Getränke kaufen');
  await expect(other.getByText('1 von 3 erledigt')).toBeVisible();
  // The dependency keeps the invitations back until the place is booked.
  await other.getByRole('button', { name: /^Einladungen verschicken: Erst nach/ }).click();
  await expect(other.getByText('1 von 3 erledigt')).toBeVisible();
  await check(other, place);
  await expect(other.getByText('2 von 3 erledigt')).toBeVisible();

  await page.reload();
  await expect(page.getByText('2 von 3 erledigt')).toBeVisible();
  await check(page, 'Einladungen verschicken');
  await page.getByRole('button', { name: 'Ziel abschließen' }).click();
  await expect(page.getByRole('button', { name: `${goal} wieder öffnen` })).toBeVisible();

  await other.goto('/erledigt');
  await expect(other.getByRole('link', { name: goal })).toContainText('3 von 3 erledigt');

  await page.goto('/listen');
  await page.getByRole('link', { name: list }).click();
  await page.getByRole('button', { name: 'Liste bearbeiten' }).click();
  await page.getByRole('button', { name: 'Verlauf' }).click();
  const entries = page.getByRole('dialog', { name: 'Verlauf' }).getByRole('listitem');
  await expect(entries.first()).toContainText(`Alex Beispiel hat „${goal}“ geändert`);
  await expect(entries.filter({ hasText: `Dana Beispiel hat „${place}“` })).toContainText(
    'Status: Offen → Erledigt',
  );
  await expect(entries.filter({ hasText: 'Erst nach' })).toContainText(`„${place}“`);
  await expect(entries.filter({ hasText: 'Zuständig: Niemand → Dana Beispiel' })).toHaveCount(1);
  await expect(entries.filter({ hasText: 'angelegt' })).toHaveCount(4);
  await expectNoViolations(page);
});
