import { readdir, readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';
import { iconNames } from '../../src/shared/icons.ts';
import { add, expectNoViolations, openNewList, row } from './helpers.ts';

test('symbol, tags and mark make a task easy to find', async ({ page }, { project }) => {
  // The search covers the lists of all tests.
  const tag = `Haus-${project.name}`;
  await openNewList(page);
  await add(page, 'Torte', 'Kerzen');
  await row(page, 'Torte').click();
  const sheet = page.getByRole('dialog');
  await sheet.getByRole('checkbox', { name: 'Markiert' }).check();
  await sheet.getByRole('button', { name: 'Symbol', exact: true }).click();
  await sheet.getByLabel('Symbol suchen').fill('geburt');
  await page.keyboard.press('Enter');
  await sheet.getByRole('button', { name: 'Torte' }).click();
  await sheet.getByRole('button', { name: 'Tags' }).click();
  await sheet.getByLabel('Neuer Tag').fill(tag);
  await page.keyboard.press('Enter');
  await sheet.getByLabel('Neuer Tag').fill(`#${tag.toUpperCase()},`);
  await expect(sheet.getByRole('button', { name: /^Tag .* entfernen$/ })).toHaveCount(1);
  await expectNoViolations(page);
  // What is typed but not confirmed counts as well.
  await sheet.getByLabel('Neuer Tag').fill('Fest');
  await sheet.getByRole('button', { name: 'Sichern' }).click();
  await expect(row(page, 'Torte')).toContainText(`#Fest #${tag}`);

  await row(page, 'Kerzen').click();
  await sheet.getByRole('button', { name: 'Tags' }).click();
  await sheet.getByLabel('Neuer Tag').fill('haus');
  await sheet.getByRole('list', { name: 'Vorschläge' }).getByRole('button').click();
  await sheet.getByRole('button', { name: 'Sichern' }).click();
  await expect(row(page, 'Kerzen')).toContainText(`#${tag}`);

  await page.goto('/markiert');
  await expect(row(page, `#${tag}`)).toContainText('Torte');
  await expectNoViolations(page);
  await page.goto('/suche');
  await page.getByLabel('Suchen').fill(`#${tag}`);
  await expect(page.getByRole('listitem').filter({ hasText: `#${tag}` })).toHaveCount(2);
});

test('the download only contains the symbols that are used', async () => {
  const folder = new URL('../../dist/web/assets/', import.meta.url);
  const files = (await readdir(folder)).filter((name) => name.endsWith('.js'));
  const code = (
    await Promise.all(files.map((name) => readFile(new URL(name, folder), 'utf8')))
  ).join();
  const library = await readdir(
    new URL('../../node_modules/lucide-react/dist/esm/icons/', import.meta.url),
  );
  const names = library.filter((name) => name.endsWith('.mjs')).map((name) => name.slice(0, -4));
  expect(names.length).toBeGreaterThan(1000);
  // Every symbol carries its name, in whatever quotes the build uses.
  const included = names.filter(
    (name) => name.includes('-') && new RegExp(`["'\`]${name}["'\`]`).test(code),
  );
  const offered = iconNames.filter((name) => name.includes('-'));
  expect(included).toEqual(expect.arrayContaining(offered));
  expect(included.length).toBeLessThan(offered.length + 80);
});
