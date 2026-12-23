import { expect, test } from '@playwright/test';

test('says that the push test is switched off by default', async ({ page }) => {
  await page.goto('/intern/push');
  await expect(page.getByRole('alert')).toContainText('ausgeschaltet');
});

test('the service worker shows a message from the server', async ({ page, context }) => {
  await context.grantPermissions(['notifications']);
  await page.goto('/heute');
  await page.evaluate(() => navigator.serviceWorker.ready);
  const worker = context.serviceWorkers()[0] ?? (await context.waitForEvent('serviceworker'));

  const result = await worker.evaluate(async () => {
    const scope = globalThis as unknown as {
      registration: ServiceWorkerRegistration;
      PushEvent: new (type: string, init: { data: string }) => Event;
    };
    const shown: { title: string; options?: NotificationOptions }[] = [];
    scope.registration.showNotification = async (title, options) => {
      shown.push(options ? { title, options } : { title });
    };
    const data = JSON.stringify({ title: 'Test', body: 'Text', path: '/heute' });
    globalThis.dispatchEvent(new scope.PushEvent('push', { data }));
    await Promise.resolve();
    return shown;
  });
  expect(result).toMatchObject([
    { title: 'Test', options: { body: 'Text', data: { path: '/heute' } } },
  ]);
});
