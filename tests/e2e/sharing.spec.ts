import { expect, test } from '@playwright/test';
import { add, expectNoViolations, openNewList, openPartner, row, shareWith } from './helpers.ts';
import { partner } from './people.ts';

test('two people edit one list, until the right is taken back', async ({
  page,
  browser,
  baseURL,
}) => {
  const name = await openNewList(page);
  await add(page, 'Milch');
  await shareWith(page, partner.name, 'Bearbeiten');

  const other = await openPartner(browser, baseURL);
  await other.goto('/listen');
  const link = other.getByRole('link', { name });
  await expect(link).toContainText('Von Alex Beispiel');
  await link.click();
  await add(other, 'Brot');
  await page.reload();
  await expect(row(page, 'Brot')).toBeVisible();

  await page.getByRole('button', { name: 'Liste bearbeiten' }).click();
  await page.getByRole('button', { name: 'Teilen' }).click();
  await page.getByLabel(`Rechte von ${partner.name}`).selectOption('Nur ansehen');
  await expect(page.getByLabel(`Rechte von ${partner.name}`)).toHaveValue('view');

  // The other phone does not know yet. The server refuses, and the text stays in the field.
  const field = other.getByLabel('Neue Aufgabe');
  await field.fill('Eier');
  await field.press('Enter');
  await expect(other.getByRole('alert')).toContainText('Du darfst diese Liste nur ansehen');

  await other.reload();
  await expect(row(other, 'Milch')).toBeVisible();
  await expect(field).toHaveCount(0);
  await expect(other.getByRole('button', { name: 'Milch abhaken' })).toBeDisabled();
  await row(other, 'Milch').click();
  await expect(other.getByRole('dialog', { name: 'Details' })).toContainText('nur ansehen');
  await expect(other.getByRole('button', { name: 'Sichern' })).toHaveCount(0);
  await expectNoViolations(other);
  await other.getByRole('button', { name: 'Fertig' }).click();

  await other.getByRole('button', { name: 'Mehr zur Liste' }).click();
  await other.getByRole('button', { name: 'Mitglieder' }).click();
  await other.getByRole('button', { name: 'Liste verlassen' }).click();
  await expectNoViolations(other);
  await other.getByRole('button', { name: 'Verlassen', exact: true }).click();
  await expect(other).toHaveURL('/listen');
  await expect(link).toHaveCount(0);
});

test('joins through a link after signing in, and the link can be ended', async ({
  page,
  browser,
  baseURL,
}) => {
  const name = await openNewList(page);
  await page.getByRole('button', { name: 'Liste bearbeiten' }).click();
  await page.getByRole('button', { name: 'Teilen' }).click();
  await page.getByRole('button', { name: 'Link', exact: true }).click();
  await page.getByRole('button', { name: 'Link erstellen' }).click();
  const url = await page.getByRole('textbox', { name: 'Link' }).inputValue();
  expect(url).toContain('/teilen#');
  // The test server announces another host name than the one under test.
  const path = new URL(url).pathname + new URL(url).hash;

  const nobody = { cookies: [], origins: [] };
  const stranger = await browser.newContext({
    baseURL: baseURL ?? '',
    locale: 'de-DE',
    storageState: nobody,
  });
  const signedOut = await stranger.newPage();
  await signedOut.goto(path);
  await expect(signedOut.getByRole('heading', { name: 'Anmelden' })).toBeVisible();
  await expect(signedOut.getByText(name)).toHaveCount(0);

  const other = await openPartner(browser, baseURL);
  await other.goto(path);
  await expect(other.getByText('Von Alex Beispiel')).toBeVisible();
  await expectNoViolations(other);
  await other.getByRole('button', { name: 'Beitreten' }).click();
  await expect(other.getByRole('heading', { name })).toBeVisible();

  await page.getByRole('button', { name: 'Link beenden' }).click();
  await expect(page.getByRole('button', { name: 'Link erstellen' })).toBeVisible();
  await other.goto('/heute');
  await other.goto(path);
  await expect(other.getByRole('alert')).toContainText('gilt nicht mehr');
});

test('assigns a task that the other person finds and completes', async ({
  page,
  browser,
  baseURL,
}) => {
  const name = await openNewList(page);
  const title = `Kuchen ${name}`;
  await add(page, title);
  await shareWith(page, partner.name, 'Nur ansehen');
  await row(page, title).click();
  const sheet = page.getByRole('dialog', { name: 'Details' });
  await sheet.getByRole('button', { name: 'Zuständig' }).click();
  await sheet.getByLabel('Zuständig').selectOption(partner.name);
  await expectNoViolations(page);
  await sheet.getByRole('button', { name: 'Sichern' }).click();
  await row(page, title).click();
  await expect(sheet.getByRole('button', { name: 'Zuständig' })).toContainText(partner.name);
  await sheet.getByRole('button', { name: 'Abbrechen' }).click();

  const other = await openPartner(browser, baseURL);
  await other.goto('/listen');
  await other.getByRole('link', { name: 'Mir zugewiesen' }).click();
  await row(other, title).click();
  await other.getByRole('dialog').getByText('In Arbeit').click();
  await expect(other.getByRole('radio', { name: 'In Arbeit' })).toBeChecked();
  await expectNoViolations(other);
  await other.getByRole('button', { name: 'Fertig' }).click();
  await row(other, title).click();
  await expect(other.getByRole('radio', { name: 'In Arbeit' })).toBeChecked();
  await other.getByRole('button', { name: 'Fertig' }).click();
  await other.getByRole('button', { name: `${title} abhaken` }).click();
  await expect(other.getByText(title)).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole('button', { name: `${title} abhaken` })).toHaveCount(0);
});

test('keeps a conversation at the task and never runs what someone writes', async ({
  page,
  browser,
  baseURL,
}) => {
  const name = await openNewList(page);
  await add(page, 'Kuchen');
  await shareWith(page, partner.name, 'Bearbeiten');
  await row(page, 'Kuchen').click();
  await page.getByRole('button', { name: 'Kommentare' }).click();
  const sheet = page.getByRole('dialog', { name: 'Kommentare' });
  const field = sheet.getByLabel('Neuer Kommentar');
  const code = '<img src=x onerror="document.title=1"> https://example.org/rezept.';
  await field.fill(code);
  await sheet.getByRole('button', { name: 'Senden' }).click();
  await expect(field).toHaveValue('');
  await expect(sheet.getByRole('listitem')).toContainText(code);
  await expect(sheet.locator('img')).toHaveCount(0);
  const link = sheet.getByRole('link');
  await expect(link).toHaveAttribute('href', 'https://example.org/rezept');
  await expect(link).toHaveAttribute('rel', 'noopener noreferrer');
  await expectNoViolations(page);

  const other = await openPartner(browser, baseURL);
  await other.goto('/listen');
  await other.getByRole('link', { name }).click();
  await row(other, 'Kuchen').click();
  await expect(other.getByRole('button', { name: 'Kommentare' })).toContainText('1');
  await other.getByRole('button', { name: 'Kommentare' }).click();
  await expect(other.getByRole('button', { name: 'Bearbeiten', exact: true })).toHaveCount(0);
  await other.getByLabel('Neuer Kommentar').fill('Klingt gutt');
  await other.keyboard.press('Escape');
  await other.getByRole('button', { name: 'Kommentare' }).click();
  await other.getByRole('button', { name: 'Senden' }).click();
  await other.getByRole('button', { name: 'Bearbeiten', exact: true }).click();
  await other.getByLabel('Kommentar bearbeiten').fill('Klingt gut');
  await other.getByRole('button', { name: 'Speichern' }).click();
  await expect(other.getByRole('listitem').filter({ hasText: 'Klingt gut' })).toContainText(
    'bearbeitet',
  );
  await other.getByRole('button', { name: 'Löschen', exact: true }).click();
  await other
    .getByRole('dialog', { name: 'Kommentar löschen?' })
    .getByRole('button', { name: 'Löschen' })
    .click();
  await expect(other.getByText('Klingt gut')).toHaveCount(0);
});

test('shows in the history who changed the date', async ({ page, browser, baseURL }) => {
  const name = await openNewList(page);
  await add(page, 'Grillen');
  await row(page, 'Grillen').click();
  await expect(page.getByRole('button', { name: 'Verlauf' })).toHaveCount(0);
  await page.keyboard.press('Escape');
  await shareWith(page, partner.name, 'Bearbeiten');

  const other = await openPartner(browser, baseURL);
  await other.goto('/listen');
  await other.getByRole('link', { name }).click();
  await row(other, 'Grillen').click();
  await other.getByRole('button', { name: 'Datum' }).click();
  await other.getByLabel('Datum', { exact: true }).fill('2035-06-01');
  await other.getByRole('button', { name: 'Sichern' }).click();
  await expect(row(other, 'Grillen')).toContainText('2035');

  await page.getByRole('button', { name: 'Liste bearbeiten' }).click();
  await page.getByRole('button', { name: 'Verlauf' }).click();
  const latest = page.getByRole('dialog').getByRole('listitem').first();
  await expect(latest).toContainText(`${partner.name} hat „Grillen“ geändert`);
  await expect(latest).toContainText('Termin: keine Angabe → Fr., 1. Juni 2035');
  await expectNoViolations(page);
});

test('a link that ended with a right is no longer offered', async ({ page }) => {
  await openNewList(page);
  await shareWith(page, partner.name, 'Bearbeiten');
  await page.getByRole('button', { name: 'Liste bearbeiten' }).click();
  await page.getByRole('button', { name: 'Teilen' }).click();
  await page.getByRole('button', { name: 'Link', exact: true }).click();
  await page.getByRole('button', { name: 'Link erstellen' }).click();
  await expect(page.getByRole('textbox', { name: 'Link' })).toBeVisible();
  await page.getByLabel(`Rechte von ${partner.name}`).selectOption('Nur ansehen');
  await expect(page.getByRole('button', { name: 'Link erstellen' })).toBeVisible();
  await expect(page.getByRole('textbox', { name: 'Link' })).toHaveCount(0);
});

test('moving a task to another list says who takes care of it there', async ({ page }) => {
  const shared = await openNewList(page);
  await shareWith(page, partner.name, 'Bearbeiten');
  const own = await openNewList(page);
  await add(page, 'Kuchen');
  const sheet = page.getByRole('dialog', { name: 'Details' });
  const list = sheet.getByRole('button', { name: /^Liste/ });
  const assignee = sheet.getByRole('button', { name: /^Zuständig/ });
  const save = sheet.getByRole('button', { name: 'Sichern' });

  await row(page, 'Kuchen').click();
  await list.click();
  await sheet.getByLabel('Liste', { exact: true }).selectOption(shared);
  await assignee.click();
  const person = sheet.getByLabel('Zuständig', { exact: true });
  await expect(person).toHaveValue('');
  await person.selectOption('Alex Beispiel');
  await save.click();
  await expect(sheet).toBeHidden();

  await page.goto('/listen');
  await page.getByRole('link', { name: shared }).click();
  await row(page, 'Kuchen').click();
  await expect(assignee).toContainText('Alex Beispiel');
  // Somebody who is not in the other list cannot come along.
  await assignee.click();
  await person.selectOption(partner.name);
  await list.click();
  await sheet.getByLabel('Liste', { exact: true }).selectOption(own);
  await save.click();
  await expect(sheet).toBeHidden();
});
