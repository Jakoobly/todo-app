import { expect, test } from '@playwright/test';
import { add, expectNoViolations, openNewList, openPartner, row, shareWith } from './helpers.ts';

test('links hang on a task and are seen by its members', async ({ page, browser, baseURL }) => {
  const list = await openNewList(page);
  await add(page, 'Hotel buchen');
  await row(page, 'Hotel').click();
  await page.getByRole('button', { name: 'Links', exact: true }).click();
  const sheet = page.getByRole('dialog', { name: 'Links', exact: true });
  await sheet.getByRole('button', { name: 'Link hinzufügen' }).click();
  await page.getByLabel('Adresse').fill('example.org/hotel');
  await page.getByLabel('Titel (freiwillig)').fill('Unser Hotel');
  await page.getByRole('button', { name: 'Sichern' }).last().click();
  const link = sheet.getByRole('link', { name: /Unser Hotel/ });
  await expect(link).toHaveAttribute('href', 'https://example.org/hotel');
  await expect(link).toContainText('example.org');
  await expect(sheet.getByRole('img')).toHaveCount(0);
  await expectNoViolations(page);
  await sheet.getByRole('button', { name: 'Fertig' }).click();
  await page.getByRole('button', { name: 'Abbrechen' }).click();
  await row(page, 'Hotel').click();
  await expect(page.getByRole('button', { name: /^Links/ })).toContainText('1');
  await page.getByRole('button', { name: 'Abbrechen' }).click();

  await shareWith(page, 'Dana Beispiel', 'Nur ansehen');
  const partner = await openPartner(browser, baseURL);
  await partner.goto('/listen');
  await partner.getByRole('link', { name: list }).click();
  await row(partner, 'Hotel').click();
  await partner.getByRole('button', { name: /^Links/ }).click();
  const theirs = partner.getByRole('dialog', { name: 'Links', exact: true });
  await expect(theirs.getByRole('link', { name: /Unser Hotel/ })).toBeVisible();
  await expect(theirs.getByRole('button', { name: /hinzufügen|entfernen/ })).toHaveCount(0);
});
