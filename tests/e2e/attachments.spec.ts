import { expect, test } from '@playwright/test';
import { add, expectNoViolations, openNewList, openPartner, row, shareWith } from './helpers.ts';

const photo = (type: string) => `src/server/attachments/fixtures/photo.${type}`;

test('pictures and links hang on a task and are seen by its members only', async ({
  page,
  browser,
  baseURL,
}) => {
  const list = await openNewList(page);
  await add(page, 'Hotel buchen');
  await row(page, 'Hotel').click();
  await page.getByRole('button', { name: 'Bilder und Links' }).click();
  const sheet = page.getByRole('dialog', { name: 'Bilder und Links' });
  const images = sheet.getByRole('list', { name: 'Bilder' }).getByRole('img');
  const input = sheet.getByLabel('Bilder hinzufügen');

  await input.setInputFiles([photo('jpg'), photo('png'), photo('webp')]);
  await expect(images).toHaveCount(3);
  // The preview was made by the browser and is shown, already turned the right way.
  await expect
    .poll(() =>
      images
        .first()
        .evaluate((image: HTMLImageElement) => [image.naturalWidth, image.naturalHeight]),
    )
    .toEqual([16, 24]);

  await input.setInputFiles({
    name: 'bild.png',
    mimeType: 'image/png',
    buffer: Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"/>'),
  });
  await expect(sheet.getByRole('alert')).toContainText('Es gehen nur Bilder im Format');
  await input.setInputFiles({
    name: 'bild.heic',
    mimeType: 'image/heic',
    buffer: Buffer.from('\0\0\0\u0018ftypheic\0\0\0\0mif1heic'),
  });
  await expect(sheet.getByRole('alert')).toContainText('kann HEIC nicht umwandeln');
  await expect(images).toHaveCount(3);

  await sheet.getByRole('button', { name: 'Link hinzufügen' }).click();
  await page.getByLabel('Adresse').fill('example.org/hotel');
  await page.getByLabel('Titel (freiwillig)').fill('Unser Hotel');
  await page.getByRole('button', { name: 'Sichern' }).last().click();
  const link = sheet.getByRole('link', { name: /Unser Hotel/ });
  await expect(link).toHaveAttribute('href', 'https://example.org/hotel');
  await expect(link).toContainText('example.org');
  await expectNoViolations(page);

  await sheet.getByRole('button', { name: 'Bild 2' }).click();
  const viewer = page.getByRole('dialog', { name: 'Bild 2 von 3' });
  await expect(viewer.getByRole('img')).toBeVisible();
  await expectNoViolations(page);
  await viewer.getByRole('button', { name: 'Bild entfernen' }).click();
  await page.getByRole('button', { name: 'Entfernen', exact: true }).click();
  await expect(images).toHaveCount(2);
  const address = (await images.first().getAttribute('src')) ?? '';
  await sheet.getByRole('button', { name: 'Fertig' }).click();
  await page.getByRole('button', { name: 'Abbrechen' }).click();
  await expect(row(page, 'Hotel')).toContainText('3 Anhänge');

  const partner = await openPartner(browser, baseURL);
  expect((await partner.request.get(address)).status()).toBe(404);
  await shareWith(page, 'Dana Beispiel', 'Nur ansehen');
  expect((await partner.request.get(address)).status()).toBe(200);
  await partner.goto('/listen');
  await partner.getByRole('link', { name: list }).click();
  await row(partner, 'Hotel').click();
  await partner.getByRole('button', { name: 'Bilder und Links' }).click();
  const theirs = partner.getByRole('dialog', { name: 'Bilder und Links' });
  await expect(theirs.getByRole('img')).toHaveCount(2);
  await expect(theirs.getByRole('button', { name: /hinzufügen|entfernen/ })).toHaveCount(0);
});
