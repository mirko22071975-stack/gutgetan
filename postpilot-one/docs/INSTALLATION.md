# Installation & Einrichtung

## 1. Voraussetzungen

- **Node.js 22 oder neuer** (`node -v`)
- **FFmpeg** (empfohlen): liefert Auflösung, Länge, Codecs und Einzelbilder für die Analyse.
  - Ubuntu/Debian: `sudo apt install ffmpeg` · macOS: `brew install ffmpeg` · Windows: https://ffmpeg.org/download.html
  - Ohne FFmpeg funktioniert die App, der Content-Check meldet Abmessungen/Länge dann als „unbekannt“ (Gelb).
- Für Produktion: **PostgreSQL 15+** (z. B. Supabase oder eigener Server).

## 2. Installation

```bash
git clone <repository>
cd gutgetan/postpilot-one
npm install
cp .env.example .env.local
```

## 3. Pflichtwerte in `.env.local`

| Variable | Wie erzeugen |
|---|---|
| `TOKEN_ENCRYPTION_KEY` | `npm run secret` – verschlüsselt Plattform-Token (AES-256-GCM). **Nicht verlieren**: ohne ihn sind gespeicherte Verbindungen unbrauchbar (dann neu verbinden). |
| `CRON_SECRET` | beliebiger langer Zufallswert, z. B. erneut `npm run secret` |
| `APP_URL` | lokale oder öffentliche Adresse, z. B. `http://localhost:3000` |

## 4. Starten

```bash
npm run dev          # Entwicklung
# oder
npm run build && npm start
```

Dann im Browser öffnen, Konto registrieren, erstes Projekt anlegen.

## 5. Datenbank

- Ohne `DATABASE_URL`: eingebettetes PostgreSQL (PGlite) unter `PGLITE_DIR` – ideal zum Ausprobieren. **Nur ein Server-Prozess** darf darauf zugreifen.
- Mit `DATABASE_URL=postgres://…`: echtes PostgreSQL. Migrationen laufen beim ersten Zugriff automatisch, alternativ `npm run db:migrate`.
- Supabase: Projekt in Region EU (Frankfurt) anlegen → *Project Settings → Database → Connection string (URI)* als `DATABASE_URL`.

## 6. Optionale Funktionen

- **KI**: siehe [API-EINRICHTUNG.md](API-EINRICHTUNG.md#anthropic-claude) (`AI_PROVIDER=anthropic`, `ANTHROPIC_API_KEY`). Zusätzlich muss jede Person in *Einstellungen → Einwilligungen* der KI-Verarbeitung zustimmen.
- **YouTube / Pinterest**: siehe [API-EINRICHTUNG.md](API-EINRICHTUNG.md).
- **Geplante Veröffentlichungen**: `/api/cron/publish` regelmäßig aufrufen, siehe [DEPLOYMENT.md](DEPLOYMENT.md#zeitplaner-cron).

## 7. Tests

```bash
npm run typecheck
npm test
```

Die Tests laufen mit einer In-Memory-Datenbank und benötigen keine Zugangsdaten. Der FFmpeg-Test wird übersprungen, wenn FFmpeg fehlt.

## 8. Als App installieren (PWA)

- **Android (Chrome)**: Menü → „App installieren“. Danach erscheint PostPilot im Teilen-Menü für Videos/Bilder.
- **iOS (Safari)**: Teilen → „Zum Home-Bildschirm“. Das Teilen-Ziel wird von iOS für Web-Apps derzeit nicht unterstützt; Dateien im Schnellmodus über „Medien auswählen“ wählen.
- **Computer (Chrome/Edge)**: Installations-Symbol in der Adressleiste.
