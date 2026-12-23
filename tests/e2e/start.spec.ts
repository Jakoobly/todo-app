import { expect, test } from '@playwright/test';

test('opens the start page without browser errors', async ({ page }) => {
  const errors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  page.on('pageerror', (error) => errors.push(error.message));

  await page.goto('/');

  await expect(page).toHaveTitle('Heute · To-dos');
  await expect(page.getByRole('heading', { name: 'Heute' })).toBeVisible();
  expect(errors).toEqual([]);
});

test('serves page and API from the same port', async ({ request }) => {
  expect((await request.get('/')).ok()).toBe(true);
  expect(await (await request.get('/api/health')).json()).toEqual({ status: 'ok' });
});
