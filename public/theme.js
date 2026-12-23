// Runs before the first paint so that a saved theme does not flash. Kept as a file because the
// content security policy forbids inline scripts. Key and values match src/web/theme/theme.ts.
try {
  const theme = localStorage.getItem('theme');
  if (theme === 'light' || theme === 'dark') document.documentElement.dataset.theme = theme;
} catch {
  // Storage can be blocked; the system setting applies then.
}
