// Runs before the first paint so that the page starts in the right language. Kept as a file because
// the content security policy forbids inline scripts, and because the offline page uses it too.
// Key and values match src/web/i18n/language.ts and src/shared/i18n.ts.
{
  const supported = ['de', 'en'];
  let language = null;
  try {
    language = localStorage.getItem('language');
  } catch {
    // Storage can be blocked; the language of the browser applies then.
  }
  if (!supported.includes(language)) {
    language = navigator.languages
      .map((tag) => tag.toLowerCase().split('-')[0])
      .find((tag) => supported.includes(tag));
  }
  document.documentElement.lang = language ?? 'de';
}
