# Projektgerüst

- **Was:** Ein Paket für Oberfläche und Server. Node 26 führt den Server-Code direkt als TypeScript aus.
- **Warum:** Kein zweiter Build-Schritt, ein Prozess und ein Port sind auf einem kleinen Gerät leicht zu betreiben.
- **Linter:** Oxlint statt ESLint, weil `typescript-eslint` TypeScript 7 noch nicht unterstützt (Stand 23.12.2026).
- **Hinweis:** Im Server nur Syntax verwenden, die sich entfernen lässt (`erasableSyntaxOnly`), und Importe mit Endung `.ts` schreiben.
