import { expect, test } from '@playwright/test';

test('opens the start page without browser errors', async ({ page }) => {
  const errors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  page.on('pageerror', (error) => errors.push(error.message));

  await page.goto('/');

  await expect(page).toHaveTitle('Heute · To-dos');
  await expect(page.getByRole('heading', { name: 'Heute', level: 1 })).toBeVisible();
  expect(errors).toEqual([]);
});

test('serves page and API from the same port', async ({ request }) => {
  expect((await request.get('/')).ok()).toBe(true);
  expect(await (await request.get('/api/health')).json()).toEqual({ status: 'ok' });
});

test('ships the licenses of the packages it contains', async ({ request }) => {
  const text = await (await request.get('/licenses.txt')).text();
  for (const name of ['react-dom', 'react-router', 'lucide-react', 'Inter (OFL-1.1)'])
    expect(text).toContain(name);
});
