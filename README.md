# To-do app

Self-hosted, installable to-do app for a small group of people.

## Requirements

- Node.js 26.15 or newer (`.nvmrc`)
- Git

## Getting started

```sh
npm ci
npm run dev
```

Then open http://localhost:5173. You do not need a `.env` as long as the defaults suit you. All variables are listed in `.env.example`.

The first time, create the administrator account in a second terminal:

```sh
npm run admin:create
```

Then sign in to the app and set up the second factor with an authenticator app. There is exactly one administrator account and no open registration. The commands in the terminal currently answer in German.

Production version with interface and API on one port (http://localhost:3000):

```sh
npm run build
npm start
```

For Docker, backups and testing on a phone, see [docs/operations.md](docs/operations.md). Checklists for trying things out: [Sprint 1](docs/acceptance-sprint-1.md), [Sprint 2](docs/acceptance-sprint-2.md)

## Checks

| Purpose                     | Command                  |
| --------------------------- | ------------------------ |
| Lint and format             | `npm run lint`           |
| Types                       | `npm run typecheck`      |
| Tests                       | `npm test`               |
| Browser tests               | `npm run test:e2e`       |
| Docker image `todo-app`     | `npm run test:docker`    |
| Package licenses            | `npm run check:licenses` |
| Vulnerabilities in packages | `npm run check:deps`     |

Run `npx playwright install chromium` once before the first browser test. Alternatively, point `PLAYWRIGHT_CHROMIUM_PATH` to an existing Chromium.

## Database

One SQLite file at `DATABASE_PATH`. Pending migrations run automatically at startup. If one fails, the server does not start and the database stays unchanged.

To change the schema, edit `src/server/db/schema.ts`, run `npm run db:generate -- --name <short-name>` and check the new file in `drizzle/`. Migrations that have been rolled out stay unchanged.

**Time rule:** Points in time such as “created at” are in UTC. Due dates consist of a date, an optional time and a time zone, so that “6 pm” is still 6 pm after the clocks change (`src/shared/due.ts`).

## Structure

- `src/web`: interface (React, Vite)
- `src/server`: server and API (Hono). Node runs the TypeScript directly, so the server has no build step.
- `src/shared`: shared Zod schemas and types
- `tests/e2e`: browser tests (Playwright)
- `docs`: operations, decisions and privacy

## Languages

The app is available in German and English. It starts in the browser's language, otherwise in German, and can be switched under “Settings”. Another language needs:

1. an entry in `src/shared/i18n.ts` and `public/language.js`
2. one file each next to `src/web/i18n/de.ts` and `src/server/i18n/de.ts`
3. its name in `src/web/i18n/LanguagePicker.tsx`, its date format in `src/web/i18n/language.ts` and its text in `public/offline.html` and `public/offline.css`

If a text is still missing after that, `npm run typecheck` reports it.

## License

[MIT](LICENSE). The packages used keep their own licenses. `npm run build` generates the license texts of the packages that run in the browser, and the app serves them at `/licenses.txt`. The icons come from [Lucide](https://lucide.dev/license) (ISC), the font is [Inter](https://github.com/rsms/inter) (SIL Open Font License 1.1). The app serves both itself.

Please report vulnerabilities [confidentially](SECURITY.md).
