import { expect, test } from '@playwright/test';
import { expectNoViolations } from './helpers.ts';

test('changes at once, reaches the server and stays after a reload', async ({ page }) => {
  await page.goto('/einstellungen');
  const choice = page.getByRole('radio', { name: 'English' });
  await page.getByRole('radio', { name: 'Deutsch' }).focus();
  await page.keyboard.press('ArrowRight');

  await expect(choice).toBeChecked();
  await expect(choice).toBeFocused();
  await expect(page.getByRole('heading', { name: 'Settings', level: 1 })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Today' }).filter({ visible: true })).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(page).toHaveTitle('Settings · To-dos');
  await expectNoViolations(page);

  await page.goto('/listen/unknown');
  await expect(page.getByRole('heading', { name: 'Page not found' })).toBeVisible();
  await page.goto('/teilen#unknown');
  await expect(
    page.getByText('This link is not valid. Check that you copied all of it.'),
  ).toBeVisible();

  await page.goto('/einstellungen');
  await page.getByText('Deutsch', { exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Einstellungen', level: 1 })).toBeVisible();
});

test.describe('in an English browser', () => {
  test.use({ locale: 'en-US', storageState: { cookies: [], origins: [] } });

  test('starts in English, also before signing in and without a connection', async ({
    page,
    context,
  }) => {
    await page.goto('/heute');
    await expect(page.getByRole('heading', { name: 'Sign in' })).toBeVisible();
    await expectNoViolations(page);

    await page.evaluate(() => navigator.serviceWorker.ready);
    await context.setOffline(true);
    await page.goto('/geplant');
    await expect(page.getByRole('heading', { name: 'No connection' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Keine Verbindung' })).toBeHidden();
  });
});

test.describe('in a browser with another language', () => {
  test.use({ locale: 'fr-FR', storageState: { cookies: [], origins: [] } });

  test('starts in German', async ({ page }) => {
    await page.goto('/heute');
    await expect(page.getByRole('heading', { name: 'Anmelden' })).toBeVisible();
  });
});
