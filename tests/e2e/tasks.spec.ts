import { expect, test } from '@playwright/test';
import { add, addSubtasks, expectNoViolations, openNewList, row } from './helpers.ts';

test('adds a task with one tap and edits the details in a sheet', async ({ page }) => {
  await openNewList(page);
  await add(page, 'Paket abholen');
  await expect(page.getByLabel('Neue Aufgabe')).toBeFocused();

  await row(page, 'Paket abholen').click();
  const sheet = page.getByRole('dialog', { name: 'Details' });
  await sheet.getByRole('button', { name: 'Datum' }).click();
  await sheet.getByRole('button', { name: 'Heute', exact: true }).click();
  await sheet.getByRole('button', { name: 'Uhrzeit', exact: true }).click();
  await sheet.getByLabel('Beginn').fill('10:00');
  await sheet.getByLabel('Ende (optional)').fill('09:00');
  await sheet.getByRole('button', { name: 'Priorität' }).click();
  await sheet.getByText('Hoch', { exact: true }).click();
  await sheet.getByRole('button', { name: 'Notizen' }).click();
  await sheet.getByLabel('Notizen').fill('Ausweis mitnehmen');
  await expectNoViolations(page);

  await sheet.getByRole('button', { name: 'Sichern' }).click();
  await expect(sheet.getByRole('alert')).toHaveText('Das Ende muss nach dem Beginn liegen');
  await sheet.getByLabel('Ende (optional)').fill('23:59');
  await sheet.getByRole('button', { name: 'Sichern' }).click();
  await expect(sheet).toBeHidden();
  // The row only tells when it is due. The rest waits in the details.
  await expect(row(page, 'Paket abholen')).toHaveText(
    /^Paket abholen(Bald fällig|Überfällig)Heute, 10:00–23:59$/,
  );

  await page.reload();
  await row(page, 'Paket abholen').click();
  await expect(sheet.getByRole('button', { name: /^Notizen/ })).toContainText('Ausweis mitnehmen');
  await expect(sheet.getByRole('button', { name: /^Priorität/ })).toContainText('Hoch');
});

test('asks before it throws away changes and gives the focus back', async ({ page }) => {
  await openNewList(page);
  await add(page, 'Fenster putzen');
  const task = row(page, 'Fenster putzen');
  await task.click();
  const sheet = page.getByRole('dialog', { name: 'Details' });
  await page.keyboard.press('Escape');
  await expect(sheet).toBeHidden();
  await expect(task).toBeFocused();

  await task.click();
  await sheet.getByLabel('Titel').fill('Etwas anderes');
  await page.keyboard.press('Escape');
  const question = page.getByRole('dialog', { name: 'Änderungen verwerfen?' });
  await expect(question).toBeVisible();
  await question.getByRole('button', { name: 'Weiter bearbeiten' }).click();
  await expect(sheet.getByLabel('Titel')).toHaveValue('Etwas anderes');
  await sheet.getByRole('button', { name: 'Abbrechen' }).click();
  await question.getByRole('button', { name: 'Verwerfen' }).click();
  await expect(sheet).toBeHidden();
  await expect(task).toContainText('Fenster putzen');
});

test('keeps the text when the server cannot be reached', async ({ page }) => {
  await openNewList(page);
  await page.route('**/api/tasks**', (route) => route.abort());
  const field = page.getByLabel('Neue Aufgabe');
  await field.fill('Wichtiger Gedanke');
  await field.press('Enter');
  await expect(page.getByRole('alert')).toContainText('Keine Verbindung zum Server');
  await expect(field).toHaveValue('Wichtiger Gedanke');

  await page.unroute('**/api/tasks**');
  await field.press('Enter');
  await expect(page.getByRole('button', { name: 'Wichtiger Gedanke abhaken' })).toBeVisible();
  await expect(page.getByRole('alert')).toHaveCount(0);

  await page.route('**/api/tasks/**', (route) => route.abort());
  await row(page, 'Wichtiger Gedanke').click();
  const sheet = page.getByRole('dialog', { name: 'Details' });
  await sheet.getByLabel('Titel').fill('Noch wichtiger');
  await sheet.getByRole('button', { name: 'Sichern' }).click();
  await expect(sheet.getByRole('alert')).toContainText('Keine Verbindung');
  await expect(sheet.getByLabel('Titel')).toHaveValue('Noch wichtiger');
});

test('checks off, undoes, deletes and restores', async ({ page }) => {
  await openNewList(page);
  const title = `Müll ${crypto.randomUUID().slice(0, 8)}`;
  await add(page, title);
  const check = page.getByRole('button', { name: `${title} abhaken` });

  await check.click();
  await expect(check).toBeHidden();
  await expectNoViolations(page);
  await page.getByRole('button', { name: 'Rückgängig' }).click();
  await expect(check).toBeVisible();

  await check.click();
  await expect(check).toBeHidden();
  await page.goto('/erledigt');
  await expect(row(page, title)).toContainText('Erledigt');
  await page.getByRole('button', { name: `${title} wieder öffnen` }).click();
  await expect(page.getByRole('button', { name: title })).toHaveCount(0);

  await page.goBack();
  await row(page, title).click();
  await page.getByRole('button', { name: 'Aufgabe löschen' }).click();
  await expect(check).toBeHidden();
  await page.goto('/papierkorb');
  await expect(page.getByText(title)).toBeVisible();
  await expectNoViolations(page);
  await page.getByRole('button', { name: `Zurückholen: ${title}` }).click();
  await expect(page.getByText(title)).toBeHidden();
  await page.goBack();
  await expect(check).toBeVisible();
});

test('repeats a task every second Tuesday', async ({ page }) => {
  await openNewList(page);
  await add(page, 'Müll');
  await row(page, 'Müll').click();
  const sheet = page.getByRole('dialog', { name: 'Details' });
  await sheet.getByRole('button', { name: 'Datum' }).click();
  await sheet.getByLabel('Datum', { exact: true }).fill('2035-01-02');
  await sheet.getByRole('button', { name: 'Wiederholung' }).click();
  await sheet.getByLabel('Wie oft?').selectOption('Wöchentlich');
  await sheet.getByLabel('Alle wie viele Wochen?').fill('2');
  await sheet.locator('label').getByText('Di', { exact: true }).click();
  await expectNoViolations(page);

  // A mistake in a closed row must become visible.
  const toggle = sheet.getByRole('button', { name: /^Wiederholung/ });
  await sheet.getByLabel('Alle wie viele Wochen?').fill('');
  await toggle.click();
  await sheet.getByRole('button', { name: 'Sichern' }).click();
  await expect(sheet.getByLabel('Alle wie viele Wochen?')).toBeFocused();
  await sheet.getByLabel('Alle wie viele Wochen?').fill('2');
  await sheet.getByRole('button', { name: 'Sichern' }).click();
  await expect(row(page, 'Müll')).toContainText('2. Jan. 2035');
  await row(page, 'Müll').click();
  await expect(toggle).toContainText('Alle 2 Wochen (Di)');
  await sheet.getByRole('button', { name: 'Abbrechen' }).click();

  const check = page.getByRole('button', { name: 'Müll abhaken' });
  await check.click();
  await expect(row(page, 'Müll')).toContainText('16. Jan. 2035');
  await page.getByRole('button', { name: 'Rückgängig' }).click();
  await expect(row(page, 'Müll')).toContainText('2. Jan. 2035');
  await expect(check).toHaveCount(1);
  await check.click();
  await expect(row(page, 'Müll')).toContainText('16. Jan. 2035');
  await check.click();
  await expect(row(page, 'Müll')).toContainText('30. Jan. 2035');
  await expect(check).toHaveCount(1);
});

test('sorts with the keyboard and deletes a list with undo', async ({ page }) => {
  const name = await openNewList(page);
  await add(page, 'Eins', 'Zwei', 'Drei');
  const titles = () => page.getByRole('button', { name: /abhaken$/ });

  await page.getByRole('button', { name: 'Aufgaben sortieren' }).press('Enter');
  const up = page.getByRole('button', { name: 'Drei nach oben' });
  await up.focus();
  await page.keyboard.press('Enter');
  await expect(up).toBeFocused();
  await page.keyboard.press('Enter');
  await page.getByRole('button', { name: 'Sichern' }).click();
  await expect(titles()).toHaveText(['', '', '']);
  await expect(titles().first()).toHaveAccessibleName('Drei abhaken');

  await page.getByRole('button', { name: 'Liste bearbeiten' }).click();
  await expectNoViolations(page);
  await page.getByRole('button', { name: 'Liste löschen' }).click();
  await page.getByRole('button', { name: 'Löschen', exact: true }).click();
  await expect(page).toHaveURL('/listen');
  await expect(page.getByRole('link', { name })).toBeHidden();
  await page.getByRole('button', { name: 'Rückgängig' }).click();
  await page.getByRole('link', { name }).click();
  await expect(titles()).toHaveCount(3);
});

test('shows changes from another device within 30 seconds', async ({ page, context }) => {
  await page.clock.install();
  await openNewList(page);
  await add(page, 'Vom Handy');

  const other = await context.newPage();
  await other.goto(page.url());
  await row(other, 'Vom Handy').click();
  await other.getByLabel('Titel').fill('Am PC geändert');
  await other.getByRole('button', { name: 'Sichern' }).click();
  await expect(row(other, 'Am PC geändert')).toBeVisible();

  await expect(row(page, 'Vom Handy')).toBeVisible();
  await page.clock.fastForward(30_000);
  await expect(row(page, 'Am PC geändert')).toBeVisible();
});

test('shows tasks of all lists by day and finds them', async ({ page, isMobile }) => {
  const mark = crypto.randomUUID().slice(0, 8);
  await page.goto('/heute');
  const field = page.getByLabel('Neue Aufgabe');
  await field.fill(`Müll ${mark}`);
  await field.press('Enter');
  await expect(row(page, `Müll ${mark}`)).toContainText('Heute');

  // Yesterday makes it overdue, and it moves to the top section.
  await row(page, `Müll ${mark}`).click();
  const sheet = page.getByRole('dialog', { name: 'Details' });
  await sheet.getByRole('button', { name: /^Datum/ }).click();
  await sheet.getByLabel('Datum', { exact: true }).fill('2026-01-01');
  await sheet.getByRole('button', { name: 'Sichern' }).click();
  const overdue = page.locator('section', {
    has: page.getByRole('heading', { name: 'Überfällig' }),
  });
  await expect(overdue.getByText(`Müll ${mark}`)).toBeVisible();
  await page.getByRole('link', { name: 'Geplant' }).click();
  await expect(overdue.getByText(`Müll ${mark}`)).toBeVisible();
  await expectNoViolations(page);

  // Phones have the search on top of the lists, larger screens in the navigation.
  await page.getByRole('link', { name: isMobile ? 'Listen' : 'Suche', exact: true }).click();
  await page.getByLabel('Suchen').fill(`mull ${mark}`);
  await expect(row(page, `Müll ${mark}`)).toBeVisible();
  await expectNoViolations(page);
  await page.getByRole('button', { name: `Müll ${mark} abhaken` }).click();
  await expect(page.getByText('Nichts gefunden')).toBeVisible();
  await page.getByLabel('Auch Erledigtes').check();
  await expect(row(page, `Müll ${mark}`)).toContainText('Erledigt');
});

test('a goal collects subtasks and asks before it is done', async ({ page }, { project }) => {
  // The archive is shared by all tests, so the name has to be unique there.
  const goal = `Sommerfest ${project.name}`;
  await openNewList(page);
  await add(page, 'Sommerfest');
  await row(page, 'Sommerfest').click();
  // Unsaved input is not lost without a question.
  await page.getByLabel('Titel').fill(goal);
  await page.getByRole('button', { name: 'Untertickets' }).click();
  await page.getByRole('button', { name: 'Weiter bearbeiten' }).click();
  await page.getByRole('button', { name: 'Sichern' }).click();
  await row(page, goal).click();
  await page.getByRole('button', { name: 'Untertickets' }).click();

  await expect(page.getByRole('heading', { name: goal })).toBeVisible();
  await expect(page.getByText('Noch keine Untertickets')).toBeVisible();
  await addSubtasks(page, 'Ort buchen', 'Getränke kaufen');
  await expect(page.getByText('0 von 2 erledigt')).toBeVisible();
  await expectNoViolations(page);

  const check = (title: string) => page.getByRole('button', { name: `${title} abhaken` }).click();
  await check('Ort buchen');
  await expect(page.getByText('1 von 2 erledigt')).toBeVisible();
  await check('Getränke kaufen');
  const question = page.getByRole('dialog', { name: 'Ist das Ziel fertig?' });
  await expect(question).toContainText(goal);
  await expectNoViolations(page);
  await question.getByRole('button', { name: 'Noch nicht' }).click();
  await expect(page.getByText('2 von 2 erledigt')).toBeVisible();

  await addSubtasks(page, 'Musik');
  await check(goal);
  const open = page.getByRole('dialog', { name: 'Untertickets mit erledigen?' });
  await expect(open).toContainText('Ein Unterticket ist noch offen.');
  await open.getByRole('button', { name: 'Abbrechen' }).click();
  await expect(page.getByText('2 von 3 erledigt')).toBeVisible();

  await page.getByRole('main').getByRole('link').first().click();
  await expect(page.getByRole('link', { name: goal })).toContainText('2 von 3 erledigt');
  await check(goal);
  await open.getByRole('button', { name: 'Alle erledigen' }).click();
  await expect(page.getByRole('link', { name: goal })).toBeHidden();
  await page.goto('/erledigt');
  await page.getByRole('link', { name: goal }).click();
  await expect(page.getByRole('heading', { name: goal })).toBeVisible();
  await expect(page.getByText('3 von 3 erledigt')).toBeVisible();

  // Deleting leads back to the list, and the way back brings everything.
  await page.getByRole('button', { name: 'Details' }).click();
  await page.getByRole('button', { name: 'Ziel mit Untertickets löschen' }).click();
  await expect(page).toHaveURL(/listen/);
  await page.getByRole('button', { name: 'Rückgängig' }).click();
  await page.goto('/erledigt');
  await expect(page.getByRole('link', { name: goal })).toBeVisible();
});

test('a task waits for another one and says so', async ({ page }) => {
  await openNewList(page);
  await add(page, 'Ort buchen', 'Einladungen verschicken');
  await row(page, 'Einladungen').click();
  await page.getByRole('button', { name: 'Erst nach' }).click();
  await page.getByRole('checkbox', { name: 'Ort buchen' }).check();
  await expectNoViolations(page);
  await page.getByRole('button', { name: 'Sichern' }).click();

  const waiting = page.getByRole('listitem').filter({ hasText: 'Einladungen' });
  const lock = page.getByRole('button', {
    name: 'Einladungen verschicken: Erst nach „Ort buchen“',
  });
  await lock.click();
  await expect(page.getByRole('status').getByText('Erst nach „Ort buchen“')).toBeVisible();

  await page.getByRole('button', { name: 'Ort buchen abhaken' }).click();
  await expect(lock).toHaveCount(0);
  await page.getByRole('button', { name: 'Einladungen verschicken abhaken' }).click();
  await expect(waiting).toBeHidden();
});

test('a waiting task hangs below the other one until that is done', async ({ page }) => {
  const rows = page.getByRole('main').getByRole('listitem');
  const lines = page.getByRole('dialog').getByRole('listitem');
  await openNewList(page);
  await add(page, 'Ort buchen', 'Kuchen backen', 'Einladungen verschicken');
  await row(page, 'Einladungen').click();
  await page.getByRole('button', { name: 'Erst nach' }).click();
  await page.getByRole('checkbox', { name: 'Ort buchen' }).check();
  await page.getByRole('button', { name: 'Sichern' }).click();
  await expect(rows).toHaveText(['Ort buchen', 'Einladungen verschicken', 'Kuchen backen']);
  const left = async (title: string) => (await rows.getByText(title).boundingBox())?.x ?? 0;
  expect(await left('Einladungen verschicken')).toBeGreaterThan((await left('Ort buchen')) + 12);
  await expectNoViolations(page);

  // Both change their place together.
  await page.getByRole('button', { name: 'Aufgaben sortieren' }).press('Enter');
  await expect(page.getByRole('button', { name: 'Einladungen verschicken nach' })).toHaveCount(2);
  await expect(
    page.getByRole('button', { name: 'Einladungen verschicken nach unten' }),
  ).toBeDisabled();
  await page.getByRole('button', { name: 'Ort buchen nach unten' }).click();
  await expect(lines).toHaveText(['Kuchen backen', 'Ort buchen', 'Einladungen verschicken']);
  await expectNoViolations(page);
  await page.getByRole('button', { name: 'Sichern' }).click();
  await expect(rows).toHaveText([/Kuchen/, /Ort buchen/, /Einladungen/]);

  await page.getByRole('button', { name: 'Ort buchen abhaken' }).click();
  await expect(rows).toHaveText([/Kuchen/, 'Einladungen verschicken']);
});

test('today shows high priority first', async ({ page }) => {
  // The page is shared with the other tests, so only these two rows count.
  const name = crypto.randomUUID().slice(0, 8);
  const rows = page.getByRole('main').getByRole('listitem').filter({ hasText: name });
  await page.goto('/heute');
  for (const title of [`Normal ${name}`, `Wichtig ${name}`]) {
    await page.getByLabel('Neue Aufgabe').fill(title);
    await page.getByLabel('Neue Aufgabe').press('Enter');
    await expect(row(page, title)).toBeVisible();
  }
  await row(page, `Wichtig ${name}`).click();
  await page.getByRole('button', { name: 'Priorität', exact: true }).click();
  await page.getByRole('dialog').getByText('Hoch', { exact: true }).click();
  await page.getByRole('button', { name: 'Sichern' }).click();
  await expect(rows).toHaveText([/Wichtig/, /Normal/]);
});
