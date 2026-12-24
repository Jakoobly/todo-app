export const password = 'ein langes Testpasswort';
export const member = { name: 'Alex Beispiel', email: 'alex@example.org' };
export const admin = { name: 'Admin Beispiel', email: 'admin@example.org' };
/** Shares lists with the member. */
export const partner = { name: 'Dana Beispiel', email: 'dana@example.org' };
/** For tests that change the account itself. */
export const other = (project: string) => ({
  name: `Bea ${project}`,
  email: `bea-${project}@example.org`,
});
