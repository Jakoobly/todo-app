import { expect, test } from '@playwright/test';
import { add, addSubtasks, openNewList, row } from './helpers.ts';

test('says at once that a change was not saved without a connection', async ({ page, context }) => {
  await openNewList(page);
  await add(page, 'Herd ausschalten');
  await context.setOffline(true);

  // A change that only waits would look saved, and be lost when the app is closed.
  await page.getByRole('button', { name: 'Herd ausschalten abhaken' }).click();
  await expect(page.getByText('Keine Verbindung zum Server')).toBeVisible();
  const field = page.getByLabel('Neue Aufgabe');
  await field.fill('Fenster schließen');
  await field.press('Enter');
  await expect(page.getByRole('alert')).toContainText('Keine Verbindung zum Server');
  await expect(field).toBeEditable();

  await context.setOffline(false);
  await field.press('Enter');
  await expect(page.getByRole('button', { name: 'Fenster schließen abhaken' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Herd ausschalten abhaken' })).toBeEnabled();
});

test('gives up on a server that never answers and keeps the text', async ({ page }) => {
  test.slow();
  await openNewList(page);
  await page.route('**/api/tasks', () => undefined);
  const field = page.getByLabel('Neue Aufgabe');
  await field.fill('Wichtiger Gedanke');
  await field.press('Enter');
  await expect(page.getByRole('alert')).toContainText('Keine Verbindung', { timeout: 30_000 });
  await expect(field).toHaveValue('Wichtiger Gedanke');
  await expect(field).toBeEditable();
});

test('does not add a task twice when only the answer got lost', async ({ page }) => {
  await openNewList(page);
  await page.route('**/api/tasks', async (route) => {
    await route.fetch();
    await route.abort();
  });
  const field = page.getByLabel('Neue Aufgabe');
  await field.fill('Milch');
  await field.press('Enter');
  await expect(page.getByRole('alert')).toContainText('Keine Verbindung');
  await page.unroute('**/api/tasks');
  await field.press('Enter');
  await expect(field).toHaveValue('');
  await expect(page.getByRole('button', { name: 'Milch abhaken' })).toHaveCount(1);

  // Wanting the same thing twice is still possible.
  await field.fill('Milch');
  await field.press('Enter');
  await expect(page.getByRole('button', { name: 'Milch abhaken' })).toHaveCount(2);
});

test('leads to the sign-in when the session has ended', async ({ page }) => {
  await page.goto('/listen');
  await expect(page.getByRole('heading', { name: 'Listen', level: 1 })).toBeVisible();
  await page.route('**/api/**', (route) =>
    route.fulfill({ status: 401, json: { error: 'Bitte zuerst anmelden' } }),
  );
  await page.getByRole('link', { name: 'Geplant' }).click();
  await expect(page.getByRole('heading', { name: 'Anmelden' })).toBeVisible();
});

test('takes back that a finished goal was opened again', async ({ page }) => {
  await openNewList(page);
  await add(page, 'Umzug');
  await row(page, 'Umzug').click();
  await page.getByRole('button', { name: 'Untertickets' }).click();
  await addSubtasks(page, 'Kisten packen');
  await page.getByRole('button', { name: 'Umzug abhaken' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Alle erledigen' }).click();
  await page.getByRole('button', { name: 'Umzug wieder öffnen' }).click();
  await expect(page.getByText('0 von 1 erledigt')).toBeVisible();
  await expect(page.getByText('Wieder offen')).toBeVisible();
  await page.getByRole('button', { name: 'Rückgängig' }).click();
  await expect(page.getByRole('button', { name: 'Umzug wieder öffnen' })).toBeVisible();
  await expect(page.getByText('1 von 1 erledigt')).toBeVisible();
});

test('postpones a period together with its end', async ({ page }) => {
  await openNewList(page);
  await add(page, 'Messe');
  await row(page, 'Messe').click();
  const sheet = page.getByRole('dialog', { name: 'Details' });
  const save = () => sheet.getByRole('button', { name: 'Sichern' }).click();
  await sheet.getByRole('button', { name: 'Datum' }).click();
  await sheet.getByLabel('Datum', { exact: true }).last().fill('2027-05-03');
  await sheet.getByRole('button', { name: 'Uhrzeit', exact: true }).click();
  await sheet.getByLabel('Beginn').fill('10:00');
  await sheet.getByLabel('Ende (optional)').fill('16:00');
  await sheet.getByLabel('Endet am').fill('2027-05-04');
  await save();
  await expect(sheet).toBeHidden();

  await row(page, 'Messe').click();
  await sheet.getByRole('button', { name: 'Datum' }).click();
  await sheet.getByLabel('Datum', { exact: true }).last().fill('2027-06-30');
  await save();
  await expect(sheet).toBeHidden();
  await expect(row(page, 'Messe')).toContainText('1. Juli');
});
