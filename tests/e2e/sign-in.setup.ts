import { expect, test } from '@playwright/test';
import { member, password } from './people.ts';

test('sign in once for all other tests', async ({ page }) => {
  await page.goto('/heute');
  await page.getByLabel('E-Mail').fill(member.email);
  await page.getByLabel('Passwort').fill(password);
  await page.getByRole('button', { name: 'Anmelden' }).click();
  await expect(page.getByRole('heading', { name: 'Heute', level: 1 })).toBeVisible();
  await page.context().storageState({ path: 'test-results/session.json' });
});
