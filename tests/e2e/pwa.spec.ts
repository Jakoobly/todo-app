import { devices, expect, test } from '@playwright/test';

test('offers a valid manifest with reachable icons', async ({ page, request }) => {
  await page.goto('/');
  const href = await page.locator('link[rel=manifest]').getAttribute('href');
  const manifest = await (await request.get(href ?? '')).json();
  expect(manifest).toMatchObject({ name: 'To-dos', display: 'standalone', start_url: '/heute' });

  for (const icon of [...manifest.icons, { src: '/icons/icon-180.png', sizes: '180x180' }]) {
    const response = await request.get(icon.src);
    expect(response.headers()['content-type']).toBe('image/png');
    // Bytes 16 to 23 of a PNG hold its width and height.
    const png = await response.body();
    expect(`${png.readUInt32BE(16)}x${png.readUInt32BE(20)}`).toBe(icon.sizes);
  }
});

test('registers a service worker that stores only the offline page', async ({ page }) => {
  await page.goto('/');
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload();
  await page.evaluate(() => fetch('/api/health'));

  const cached = await page.evaluate(async () => {
    const names = await caches.keys();
    const keys = await Promise.all(names.map(async (name) => (await caches.open(name)).keys()));
    return keys.flat().map((request) => new URL(request.url).pathname);
  });
  expect(cached.toSorted()).toEqual(['/language.js', '/offline.css', '/offline.html']);
});

test('explains a missing connection instead of showing an empty page', async ({
  page,
  context,
}) => {
  await page.goto('/heute');
  await page.evaluate(() => navigator.serviceWorker.ready);

  await context.setOffline(true);
  await expect(page.getByText('Keine Verbindung.')).toBeVisible();
  await page.goto('/geplant');
  await expect(page.getByRole('heading', { name: 'Keine Verbindung' })).toBeVisible();

  await context.setOffline(false);
  await page.getByRole('link', { name: 'Erneut versuchen' }).click();
  await expect(page.getByRole('heading', { name: 'Geplant' })).toBeVisible();
});

test.describe('new version', () => {
  test.use({ serviceWorkers: 'block' });

  test('is announced and loaded with one tap', async ({ page }) => {
    let outdated = true;
    await page.route('/version.txt', (route) =>
      outdated ? route.fulfill({ body: 'newer-build' }) : route.continue(),
    );
    await page.goto('/heute');
    await expect(page.getByText('Neue Version verfügbar')).toBeVisible();

    outdated = false;
    await page.getByRole('button', { name: 'Neu laden' }).click();
    await expect(page.getByRole('heading', { name: 'Heute', level: 1 })).toBeVisible();
    await expect(page.getByText('Neue Version verfügbar')).toBeHidden();
  });
});

test.describe('on an iPhone', () => {
  test.use({ userAgent: devices['iPhone 15'].userAgent });

  test('shows the steps for the home screen', async ({ page }) => {
    await page.goto('/einstellungen');
    await expect(page.getByRole('heading', { name: 'App installieren' })).toBeVisible();
    await expect(page.getByText('Zum Home-Bildschirm')).toBeVisible();
  });
});
