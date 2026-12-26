# Language choice

- **What:** Interface, server messages and offline page in German and English, switchable in the settings. Package: i18next (MIT), without the React add-on.
- **Per device:** Like light and dark, the choice is kept in `localStorage`, because it is needed before sign-in. Without a choice, the browser's language applies. There is no new field on the account.
- **Server:** Errors carry a key instead of a sentence. They are only translated in the response, based on `Accept-Language`.
- **Switching:** `t()` is a plain function. Only `AppLayout` and `SettingsPage` listen for changes with `useLanguage`; everything else is rebuilt when opened. Anyone offering the choice elsewhere has to add that there.
- **Deliberately German:** addresses such as `/heute`, the internal test pages and the name of the first list of existing accounts.
- **English only:** commands in the terminal, see [Documentation in English](2026-12-26-english-docs.md).
- **Note:** Push messages (Sprint 3) need the language on the server, ideally stored together with the push address of the device.
