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

Fertige Fassung mit Oberfläche und API über einen Port (http://localhost:3000):

```sh
npm run build
npm start
```

## Prüfen

| Zweck             | Befehl               |
| ----------------- | -------------------- |
| Lint und Format   | `npm run lint`       |
| Typen             | `npm run typecheck`  |
| Tests             | `npm test`           |
| Browser-Tests     | `npm run test:e2e`   |
| Lücken in Paketen | `npm run check:deps` |

Vor dem ersten Browser-Test einmal `npx playwright install chromium` ausführen. Alternativ zeigt `PLAYWRIGHT_CHROMIUM_PATH` auf ein vorhandenes Chromium.

## Aufbau

- `src/web`: Oberfläche (React, Vite)
- `src/server`: Server und API (Hono). Node führt das TypeScript direkt aus, deshalb gibt es keinen Build-Schritt für den Server.
- `src/shared`: gemeinsame Zod-Schemas und Typen
- `tests/e2e`: Browser-Tests (Playwright)
- `docs`: Entscheidungen und Datenschutz
