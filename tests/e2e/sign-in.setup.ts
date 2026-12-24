import { expect, test } from '@playwright/test';
import { member, partner, password } from './people.ts';

for (const [email, path, address] of [
  [member.email, 'test-results/session.json', '10.0.0.1'],
  [partner.email, 'test-results/partner.json', '10.0.0.2'],
] as const) {
  test(`sign in ${email} once for all other tests`, async ({ page }) => {
    // Only three sign-ins in ten seconds are allowed per address, and others need them, too.
    await page.setExtraHTTPHeaders({ 'x-forwarded-for': address });
    await page.goto('/heute');
    await page.getByLabel('E-Mail').fill(email);
    await page.getByLabel('Passwort').fill(password);
    await page.getByRole('button', { name: 'Anmelden' }).click();
    await expect(page.getByRole('heading', { name: 'Heute', level: 1 })).toBeVisible();
    await page.context().storageState({ path });
  });
}
