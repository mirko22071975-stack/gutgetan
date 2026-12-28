# Systemarchitektur

## Überblick

```
 Browser / installierte PWA (Desktop, Android, iOS)
   │  HTTPS, Sitzungs-Cookie (HttpOnly, SameSite=Lax)
   ▼
 Next.js-Server (Node.js) ───────────────────────────────────────────────┐
   ├─ Seiten (React Server Components) + Server-Aktionen                 │
   ├─ API-Routen: Upload (Stream), Medien (Range, Eigentümerprüfung),     │
   │  OAuth Start/Callback, Cron, Export, Health                         │
   ├─ lib/ai        austauschbare Textgeneratoren (Vorlage | Anthropic)  │
   ├─ lib/check     Content-Check (Ampel)                                 │
   ├─ lib/publish   Adapter je Plattform + Auftragslauf (Idempotenz)     │
   └─ lib/media     Speicher + ffprobe/ffmpeg ─────► FFmpeg (Prozess)     │
   │                                                                      │
   ├──► PostgreSQL (Supabase / eigener Server)  bzw. PGlite lokal         │
   ├──► Geschützter Dateispeicher (lokales Volume; später S3-kompatibel)  │
   ├──► Plattform-APIs (YouTube, Pinterest; später Meta, TikTok …)        │
   └──► KI-Anbieter (optional, nur mit Einwilligung)                      │
                                                                          │
 Externer Zeitplaner (System-Cron/Hosting-Cron) ── POST /api/cron/publish ┘
```

**Warum kein reines GitHub Pages?** OAuth-Geheimnisse, verschlüsselte Token, geschützte Medien, Uploads und geplante Veröffentlichungen erfordern einen Server. GitHub Pages liefert nur statische Dateien.

## Entscheidungen

| Thema | Entscheidung | Begründung |
|---|---|---|
| Framework | Next.js App Router, TypeScript strict | Frontend + Server in einem Projekt, PWA-fähig, später Capacitor möglich |
| Datenbank | PostgreSQL, Zugriff über schlankes SQL-Modul (`lib/db.ts`) | Keine ORM-Bindung; läuft auf Supabase, Neon, eigenem Server; PGlite für lokal/Tests |
| Authentifizierung | eigene E-Mail/Passwort-Anmeldung (scrypt), Sitzungen in DB (nur SHA-256 des Tokens gespeichert) | keine Fremdabhängigkeit; später austauschbar (z. B. Supabase Auth, Passkeys) |
| Token-Speicherung | AES-256-GCM mit Server-Schlüssel `TOKEN_ENCRYPTION_KEY` | Token nie im Klartext, nie im Browser |
| Medien | Upload als Datenstrom, Original unverändert, SHA-256, Auslieferung nur an Eigentümer | große Videos ohne Speicherspitzen, Duplikaterkennung |
| KI | Interface `TextGenerator`; Standard „Vorlage ohne KI“ | keine Abhängigkeit von einem Anbieter, kein Zwang zu kostenpflichtigen Diensten |
| Veröffentlichung | ein Auftrag je Variante × Zielkonto, `idempotency_key UNIQUE`, atomarer Statuswechsel | keine Doppelposts, gezielter Neustart |
| Hintergrundaufträge | Phase 1: Start direkt nach Bestätigung im Serverprozess + Cron-Endpunkt für geplante Aufträge | einfach betreibbar; Phase 2: eigener Worker/Queue (z. B. pg-boss) für lange Uploads und Wiederholungen mit Backoff |

## Veröffentlichungsablauf

```
Variante ──(Content-Check: alle Rot/Gelb bestätigt?)──► createJob
   createJob: INSERT … ON CONFLICT (idempotency_key) DO NOTHING
     ├─ API-Konto  → status ready / scheduled
     └─ manuell    → status manual_action_required / scheduled
runJob: UPDATE … SET status='uploading' WHERE status IN ('ready','scheduled','failed')  ← nur ein Lauf gewinnt
   ├─ Erfolg mit Beitrags-ID → published (+ external_post_id, external_url)
   └─ Fehler / keine ID      → failed (+ last_error) → „Erneut versuchen“
Hängt ein Upload > 30 Min. → kein automatischer Neustart (Doppelpost-Gefahr); Nutzer prüft auf der Plattform und markiert.
```

Statuswerte: Nicht verbunden (Konto), Bereit, Geplant, Wird hochgeladen, Wird verarbeitet, Veröffentlicht, Manuelle Aktion erforderlich, Fehlgeschlagen.

## Datenbank

Migration: [`db/migrations/0001_init.sql`](../db/migrations/0001_init.sql)

| Tabelle | Zweck |
|---|---|
| `users`, `sessions` | Konten, Sitzungen (Token-Hash, Ablauf) |
| `user_consents` | Einwilligungen (KI-Verarbeitung, Gedächtnis, Training) |
| `projects` | Projekt-/Markenprofil |
| `memory_entries` | Content-Gedächtnis je Projekt mit `source_type` + `source_ref` |
| `media_assets` | Mediendateien (Metadaten, SHA-256, Speicherschlüssel) |
| `content_items`, `content_media` | zentraler Inhalt + zugeordnete Medien (Kampagnen-Kern) |
| `post_variants` | Plattform-Varianten (bearbeitbar, bestätigte Prüfhinweise) |
| `social_accounts`, `oauth_states` | verbundene Konten (verschlüsselte Token), OAuth-Status mit PKCE |
| `publish_jobs` | Veröffentlichungsaufträge (Idempotenz, Status, Beitrags-ID/-Link) |
| `audit_log` | Sicherheitsereignisse ohne Inhalte |
| `rate_limits` | Ratenbegrenzung (Anmeldung, Uploads, KI) |

Alle Benutzerdaten hängen per `ON DELETE CASCADE` am Benutzer → Kontolöschung entfernt alles.
Geplante Erweiterungen (Phase 2): `campaigns`, `sources` (Fachmodus mit Studientyp/Evidenz), `partnerships` + `deliverables`, `media_renditions` (Konvertierungen), `teams`/`memberships` (Business).

## Sicherheit & Datenschutz (umgesetzt)

- Passwörter: scrypt (N=16384, r=8, p=1), Mindestlänge 10, zeitkonstante Prüfung.
- Sitzung: zufälliges 256-Bit-Token, in DB nur als SHA-256, Cookie HttpOnly/Secure (Produktion)/SameSite=Lax, 30 Tage.
- CSRF: Server-Aktionen mit Next.js-Origin-Prüfung; Upload-Route prüft `Origin`.
- Datentrennung: jede Abfrage mit `user_id`; Tests prüfen fremden Zugriff (`tests/db.test.ts`).
- OAuth: `state` (einmalig, 15 Min.), PKCE (wo unterstützt), Rückleitung nur an `APP_URL`.
- Token: AES-256-GCM; Widerruf beim Trennen; keine Token im Export.
- Medien: außerhalb von `/public`, nur angemeldet und als Eigentümer abrufbar; Service Worker cacht keine privaten Inhalte.
- Ratenbegrenzung: Anmeldung, Registrierung, Uploads, KI-Aufrufe.
- Protokollierung: nur Aktion + Ziel-Kürzel, keine Inhalte/Token.
- Sicherheits-Header: `nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`, `Permissions-Policy`.
- DSGVO: Datenexport (JSON), Kontolöschung inkl. Dateien, Gedächtnis löschen, Einwilligungsverwaltung, Vorlagen für Datenschutz/Impressum.
- Datensicherung: siehe [DEPLOYMENT.md](DEPLOYMENT.md#datensicherung).
