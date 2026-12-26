# Vorgezogene Sicherheitsprüfung

- **Was:** `src/server/rights.test.ts` prüft jeden Endpunkt mit fünf Rollen: Besitz, bearbeiten, ansehen, fremd, Verwaltung. Fehlt ein Endpunkt in der Tabelle, schlägt der Test fehl.
- **Was:** Passwortversuche zählen, bevor die Antwort feststeht. Alle Stellen, die eine angemeldete Person nach dem Passwort fragen, teilen sich ein Limit. Die Anmeldung nimmt nur JSON an.
- **Was:** Eine Serie wirkt nur noch innerhalb einer Liste. Daten enden mit dem Jahr 9998.
- **Warum:** Die App ist über die Testadresse schon vor Sprint 3 öffentlich erreichbar.
- **Hinweis:** Neues aus Sprint 3, das Zielgerät und der Belastungstest werden mit S3-11 geprüft.
