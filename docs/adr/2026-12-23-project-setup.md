# Project setup

- **What:** One package for interface and server. Node 26 runs the server code directly as TypeScript.
- **Why:** With no second build step, one process and one port are easy to run on a small device.
- **Linter:** Oxlint instead of ESLint, because `typescript-eslint` does not support TypeScript 7 yet (as of 2026-12-23).
- **Note:** On the server, only use syntax that can be stripped (`erasableSyntaxOnly`), and write imports with the `.ts` extension.
