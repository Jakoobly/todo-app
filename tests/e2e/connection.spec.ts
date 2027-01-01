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

test('does not add a comment or link twice when only the answer got lost', async ({ page }) => {
  await openNewList(page);
  await add(page, 'Reise');
  await row(page, 'Reise').click();
  for (const path of ['comments', 'links']) {
    // oxlint-disable-next-line no-await-in-loop -- once for each of the two
    await page.route(`**/api/tasks/*/${path}`, async (route) => {
      if (route.request().method() === 'GET') return route.fallback();
      await route.fetch();
      await route.abort();
      return page.unroute(`**/api/tasks/*/${path}`);
    });
  }

  await page.getByRole('button', { name: 'Kommentare' }).click();
  const comments = page.getByRole('dialog', { name: 'Kommentare' });
  await comments.getByLabel('Neuer Kommentar').fill('Wann geht es los?');
  const send = comments.getByRole('button', { name: 'Senden' });
  await send.click();
  await expect(comments.getByRole('alert')).toContainText('Keine Verbindung');
  await send.click();
  await expect(comments.getByLabel('Neuer Kommentar')).toHaveValue('');
  await expect(comments.getByRole('listitem')).toHaveCount(1);
  await comments.getByRole('button', { name: 'Fertig' }).click();

  await page.getByRole('button', { name: 'Links', exact: true }).click();
  const links = page.getByRole('dialog', { name: 'Links', exact: true });
  await links.getByRole('button', { name: 'Link hinzufügen' }).click();
  const form = page.getByRole('dialog', { name: 'Neuer Link' });
  await form.getByLabel('Adresse').fill('example.org');
  await form.getByRole('button', { name: 'Sichern' }).click();
  await expect(form.getByRole('alert')).toContainText('Keine Verbindung');
  await form.getByRole('button', { name: 'Sichern' }).click();
  await expect(form).toBeHidden();
  await expect(links.getByRole('listitem')).toHaveCount(1);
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

test('typing a year neither loses the end of a period nor breaks the page', async ({ page }) => {
  await openNewList(page);
  await add(page, 'Messe');
  await row(page, 'Messe').click();
  const sheet = page.getByRole('dialog', { name: 'Details' });
  const date = sheet.getByLabel('Datum', { exact: true }).last();
  await sheet.getByRole('button', { name: 'Datum' }).click();
  await date.fill('2027-05-03');
  await sheet.getByRole('button', { name: 'Uhrzeit', exact: true }).click();
  await sheet.getByLabel('Beginn').fill('10:00');
  await sheet.getByLabel('Ende (optional)').fill('16:00');
  await sheet.getByLabel('Endet am').fill('2027-05-04');

  // The browser reports the years 0002, 0020 and 0203 on the way.
  await date.click({ position: { x: 20, y: 20 } });
  await page.keyboard.type('05052035', { delay: 20 });
  await expect(date).toHaveValue('2035-05-05');
  await expect(sheet.getByLabel('Endet am')).toHaveValue('2035-05-06');
  // A digit too much must not make a date that the app cannot show.
  await page.keyboard.type('1', { delay: 20 });
  await expect(date).toHaveValue(/^\d{4}-05-05$/);
  await expect(sheet.getByLabel('Titel')).toBeVisible();
});

test('keeps the details open when their task leaves the page meanwhile', async ({ page }) => {
  await openNewList(page);
  await add(page, 'Anruf');
  const url = page.url();
  const answer = await page.request.get(`/api/lists/${url.split('/').at(-1)}/tasks`);
  for (const path of ['/heute', '/markiert']) {
    /* oxlint-disable no-await-in-loop -- one page after the other */
    let tasks: unknown = await answer.json();
    await page.route(/\/api\/(today\?|flagged)/, (route) => route.fulfill({ json: tasks }));
    await page.goto(path);
    await row(page, 'Anruf').click();
    const sheet = page.getByRole('dialog', { name: 'Details' });
    await sheet.getByLabel('Titel').fill('Anruf beim Amt');
    tasks = [];
    await page.evaluate(() =>
      document.dispatchEvent(new Event('visibilitychange', { bubbles: true })),
    );
    await expect(page.getByRole('button', { name: 'Anruf abhaken' })).toHaveCount(0);
    await expect(sheet.getByLabel('Titel')).toHaveValue('Anruf beim Amt');
    await page.unrouteAll();
    /* oxlint-enable no-await-in-loop */
  }
});

test('does not ask about changes that nobody made', async ({ page }) => {
  await openNewList(page);
  await add(page, 'Streichen', 'Farbe', 'Pinsel');
  await row(page, 'Streichen').click();
  const sheet = page.getByRole('dialog', { name: 'Details' });
  await sheet.getByRole('button', { name: /^Erst nach/ }).click();
  await sheet.getByRole('checkbox', { name: 'Farbe' }).check();
  await sheet.getByRole('checkbox', { name: 'Pinsel' }).check();
  await sheet.getByRole('button', { name: 'Sichern' }).click();
  await expect(sheet).toBeHidden();
  // What is done comes first once the choice is loaded.
  await page.getByRole('button', { name: 'Pinsel abhaken' }).click();
  await expect(page.getByRole('button', { name: 'Pinsel abhaken' })).toHaveCount(0);
  await page.reload();
  await page.route('**/candidates', async (route) => {
    await new Promise((resolve) => {
      setTimeout(resolve, 300);
    });
    await route.continue();
  });
  await row(page, 'Streichen').click();
  await page.waitForResponse('**/candidates');
  const choices = sheet.locator('label').filter({ has: page.locator('input[name=after]') });
  await expect(choices.first()).toContainText('Pinsel');
  await sheet.getByRole('button', { name: 'Abbrechen' }).click();
  await expect(sheet).toBeHidden();
});
