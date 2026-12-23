# PostPilot One – Hinweise für Entwickler und KI-Assistenten

Dieses Unterverzeichnis ist eine **eigenständige Next.js-Anwendung (PWA)** – nicht Teil der Expo-App „Gutgetan“ im übergeordneten Verzeichnis. Die Expo-Regeln aus `../AGENTS.md` gelten hier nicht.

- Stack: Next.js 16 (App Router), React 19, TypeScript (strict), Tailwind CSS 4, PostgreSQL/PGlite, Vitest.
- Routen in `src/app/`, Logik in `src/lib/`, Komponenten in `src/components/`.
- Vor Abschluss: `npm run typecheck`, `npm test`, `npm run build`.
- Verbindliche Regeln: keine erfundenen API-Endpunkte, keine simulierten Veröffentlichungserfolge, keine inoffizielle Automatisierung, keine Veröffentlichung ohne Bestätigung, keine Geheimnisse im Code.
- Jede Datenbankabfrage mit Benutzerdaten filtert nach `user_id` (siehe `src/lib/repo.ts`).
- Neue Plattform: Adapter in `src/lib/publish/` anlegen und in `registry.ts` eintragen; Regeln in `src/lib/platforms/catalog.ts` mit `verified`-Kennzeichnung.
