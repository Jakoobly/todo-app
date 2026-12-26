# To-do-App

Selbst gehostete, installierbare To-do-App für einen kleinen Personenkreis.

## Voraussetzungen

- Node.js 26.15 oder neuer (`.nvmrc`)
- Git

## Starten

```sh
npm ci
npm run dev
```

Dann http://localhost:5173 öffnen. Eine `.env` ist nicht nötig, solange die Standardwerte passen. Alle Variablen stehen in `.env.example`.

Beim ersten Mal in einem zweiten Terminal das Verwalterkonto anlegen:

```sh
npm run admin:create
```

Danach in der App anmelden und den zweiten Faktor mit einer Authenticator-App einrichten. Es gibt genau ein Verwalterkonto, eine freie Registrierung gibt es nicht.

Fertige Fassung mit Oberfläche und API über einen Port (http://localhost:3000):

```sh
npm run build
npm start
```

Mit Docker, Sicherung und Tests am Handy: [docs/betrieb.md](docs/betrieb.md). Checklisten zum Ausprobieren: [Sprint 1](docs/abnahme-sprint-1.md), [Sprint 2](docs/abnahme-sprint-2.md)

## Prüfen

| Zweck                   | Befehl                   |
| ----------------------- | ------------------------ |
| Lint und Format         | `npm run lint`           |
| Typen                   | `npm run typecheck`      |
| Tests                   | `npm test`               |
| Browser-Tests           | `npm run test:e2e`       |
| Docker-Image `todo-app` | `npm run test:docker`    |
| Lizenzen der Pakete     | `npm run check:licenses` |
| Lücken in Paketen       | `npm run check:deps`     |

Vor dem ersten Browser-Test einmal `npx playwright install chromium` ausführen. Alternativ zeigt `PLAYWRIGHT_CHROMIUM_PATH` auf ein vorhandenes Chromium.

## Datenbank

Eine SQLite-Datei unter `DATABASE_PATH`. Beim Start laufen ausstehende Migrationen automatisch. Schlägt eine fehl, startet der Server nicht und die Datenbank bleibt unverändert.

Schema ändern: `src/server/db/schema.ts` bearbeiten, `npm run db:generate -- --name <kurzer-name>` ausführen und die neue Datei in `drizzle/` prüfen. Ausgerollte Migrationen bleiben unverändert.

**Zeitregel:** Zeitpunkte wie "erstellt am" stehen in UTC. Fälligkeiten bestehen aus Datum, optionaler Uhrzeit und Zeitzone, damit "18 Uhr" auch nach der Zeitumstellung 18 Uhr bleibt (`src/shared/due.ts`).

## Aufbau

- `src/web`: Oberfläche (React, Vite)
- `src/server`: Server und API (Hono). Node führt das TypeScript direkt aus, deshalb gibt es keinen Build-Schritt für den Server.
- `src/shared`: gemeinsame Zod-Schemas und Typen
- `tests/e2e`: Browser-Tests (Playwright)
- `docs`: Entscheidungen und Datenschutz

## Sprachen

Die App gibt es auf Deutsch und Englisch. Sie startet in der Sprache des Browsers, sonst auf Deutsch, und lässt sich unter „Einstellungen“ umstellen. Eine weitere Sprache braucht:

1. einen Eintrag in `src/shared/i18n.ts` und `public/language.js`
2. je eine Datei neben `src/web/i18n/de.ts` und `src/server/i18n/de.ts`
3. ihren Namen in `src/web/i18n/LanguagePicker.tsx`, ihr Datumsformat in `src/web/i18n/language.ts` und ihren Text in `public/offline.html` und `public/offline.css`

Fehlt danach ein Text, meldet ihn `npm run typecheck`.

## Lizenz

[MIT](LICENSE). Verwendete Pakete behalten ihre eigenen Lizenzen. Die Lizenztexte der Pakete, die im Browser laufen, erzeugt `npm run build` und liefert die App unter `/licenses.txt` aus. Die Symbole stammen von [Lucide](https://lucide.dev/license) (ISC), die Schrift ist [Inter](https://github.com/rsms/inter) (SIL Open Font License 1.1). Beides liefert die App selbst aus.

Sicherheitslücken bitte [vertraulich melden](SECURITY.md).
