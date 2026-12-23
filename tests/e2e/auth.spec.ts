import { AxeBuilder } from '@axe-core/playwright';
import { createOTP } from '@better-auth/utils/otp';
import { expect, type Page, test } from '@playwright/test';
import { admin, other, password } from './people.ts';

test.use({ storageState: { cookies: [], origins: [] } });

// The sign-in limit counts per sender, so every test gets an address of its own.
const octet = () => Math.floor(Math.random() * 254) + 1;
test.beforeEach(({ page }) =>
  page.setExtraHTTPHeaders({ 'x-forwarded-for': `10.${octet()}.${octet()}.${octet()}` }),
);

async function signIn(page: Page, email: string, secret = password) {
  await page.getByLabel('E-Mail').fill(email);
  await page.getByLabel('Passwort').fill(secret);
  await page.getByRole('button', { name: 'Anmelden' }).click();
}

const expectNoViolations = async (page: Page) =>
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);

test('shows nothing but the sign-in to strangers and explains a wrong password', async ({
  page,
}) => {
  await page.goto('/listen');
  await expect(page.getByRole('heading', { name: 'Anmelden' })).toBeVisible();
  await expect(page.getByRole('navigation')).toHaveCount(0);
  await expectNoViolations(page);

  await signIn(page, 'niemand@example.org');
  await expect(page.getByRole('alert')).toHaveText('E-Mail oder Passwort stimmt nicht.');
});

test('manages the own account in sheets and signs out', async ({ page }, { project }) => {
  const person = other(project.name);
  await page.goto('/einstellungen');
  await signIn(page, person.email);

  await page.getByRole('button', { name: /^Name/ }).click();
  await page.getByRole('dialog').getByLabel('Name').fill('Bea Neu');
  await page.getByRole('button', { name: 'Sichern' }).click();
  await expect(page.getByRole('dialog')).toBeHidden();
  await expect(page.getByRole('button', { name: /^Name/ })).toContainText('Bea Neu');

  await page.getByRole('button', { name: 'Passwort ändern' }).click();
  await page.getByLabel('Aktuelles Passwort').fill('stimmt leider nicht');
  await page.getByLabel('Neues Passwort').fill('ein ganz anderes Passwort');
  await page.getByRole('button', { name: 'Sichern' }).click();
  await expect(page.getByRole('alert')).toHaveText('Das aktuelle Passwort stimmt nicht');
  await expect(page.getByLabel('Neues Passwort')).toHaveValue('ein ganz anderes Passwort');
  await page.getByLabel('Aktuelles Passwort').fill(password);
  await page.getByRole('button', { name: 'Sichern' }).click();
  await expect(page.getByRole('dialog')).toBeHidden();

  await page.getByRole('button', { name: /^Abmelden/ }).click();
  await expect(page.getByRole('heading', { name: 'Anmelden' })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Anmelden' })).toBeVisible();
});

test('lets the administrator set up the second factor, invite and remove', async ({
  page,
  browser,
}, { project }) => {
  test.skip(project.name !== 'desktop', 'There is only one administrator to set up.');
  await page.goto('/heute');
  await signIn(page, admin.email);
  await expect(page.getByRole('heading', { name: 'Konto schützen' })).toBeVisible();
  await page.getByLabel('Passwort bestätigen').fill(password);
  await page.getByRole('button', { name: 'Weiter' }).click();

  await expect(page.getByRole('img', { name: /QR-Code/ })).toBeVisible();
  await expectNoViolations(page);
  const appLink = page.getByRole('link', { name: 'Auf diesem Gerät öffnen' });
  const uri = new URL((await appLink.getAttribute('href')) ?? '');
  await page.getByRole('button', { name: 'Weiter' }).click();
  await expect(page.getByRole('listitem')).toHaveCount(10);

  const code = await createOTP(fromBase32(uri.searchParams.get('secret') ?? '')).totp();
  await page.getByLabel('Code aus der Authenticator-App').fill(code);
  await page.getByRole('button', { name: 'Bestätigen' }).click();
  await expect(page.getByRole('heading', { name: 'Heute', level: 1 })).toBeVisible();

  // Goes on as the administrator: a missing backup must stand out.
  await page.getByRole('link', { name: 'Einstellungen' }).click();
  await page.getByRole('button', { name: 'Sicherung Nicht eingerichtet' }).click();
  await expect(page.getByRole('dialog', { name: 'Sicherung' })).toContainText(
    'noch keine Sicherung',
  );
  await expectNoViolations(page);
  await page.getByRole('button', { name: 'Fertig' }).click();

  // Invite someone, let them join, remove them again.
  await page.getByRole('link', { name: 'Personen und Einladungen' }).click();
  await page.getByRole('button', { name: 'Person einladen' }).click();
  await page.getByLabel('Für wen?').fill('Für Cleo');
  await page.getByRole('button', { name: 'Link erstellen' }).click();
  const link = await page.getByLabel('Link', { exact: true }).inputValue();
  await expectNoViolations(page);
  await page.getByRole('button', { name: 'Fertig' }).click();
  await expect(page.getByRole('button', { name: /Für Cleo/ })).toBeVisible();

  const guestContext = await browser.newContext({ storageState: { cookies: [], origins: [] } });
  const guest = await guestContext.newPage();
  await guest.goto(link.replace('localhost', '127.0.0.1'));
  await expectNoViolations(guest);
  await guest.getByLabel('Name').fill('Cleo Beispiel');
  await guest.getByLabel('E-Mail').fill('cleo@example.org');
  await guest.getByLabel('Passwort').fill(password);
  await guest.getByRole('button', { name: 'Konto anlegen' }).click();
  await expect(guest.getByRole('heading', { name: 'Heute', level: 1 })).toBeVisible();
  await guest.goto(link.replace('localhost', '127.0.0.1'));
  await guest.reload();
  await expect(guest.getByRole('alert')).toContainText('schon benutzt');

  await page.reload();
  await page.getByRole('button', { name: /Cleo Beispiel/ }).click();
  await page.getByRole('button', { name: 'Person entfernen' }).click();
  await page.getByRole('button', { name: 'Entfernen', exact: true }).click();
  await expect(page.getByRole('button', { name: /Cleo Beispiel/ })).toBeHidden();
  await guest.goto('/heute');
  await expect(guest.getByRole('heading', { name: 'Anmelden' })).toBeVisible();
  await guestContext.close();
});

function fromBase32(value: string): string {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  const bits = [...value].map((char) => alphabet.indexOf(char).toString(2).padStart(5, '0'));
  const bytes = bits.join('').match(/.{8}/g) ?? [];
  return bytes.map((byte) => String.fromCharCode(Number.parseInt(byte, 2))).join('');
}
