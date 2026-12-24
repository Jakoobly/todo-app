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
  await expect(page.getByText(`Zuständig: ${partner.name}`)).toBeAttached();

  const other = await openPartner(browser, baseURL);
  await other.goto('/listen');
  await other.getByRole('link', { name: 'Mir zugewiesen' }).click();
  await row(other, title).click();
  await other.getByRole('dialog').getByText('In Arbeit').click();
  await expect(other.getByRole('radio', { name: 'In Arbeit' })).toBeChecked();
  await expectNoViolations(other);
  await other.getByRole('button', { name: 'Fertig' }).click();
  await expect(row(other, title)).toContainText('In Arbeit');
  await other.getByRole('button', { name: `${title} abhaken` }).click();
  await expect(other.getByText(title)).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole('button', { name: `${title} abhaken` })).toHaveCount(0);
});
