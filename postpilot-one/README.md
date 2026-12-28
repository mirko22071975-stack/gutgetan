# PostPilot One

**Create once. Be everywhere. – Einmal erstellen. Überall veröffentlichen.**

PostPilot One ist ein persönlicher Content-Assistent: Video, Bilder, Text oder Sprachnachricht einmal hochladen, Projekt wählen – die App erstellt plattformgerechte Beiträge, prüft sie mit einem verständlichen Ampelsystem und veröffentlicht nach deiner Bestätigung zentral (per offizieller API oder per einfacher manueller Übergabe).

> Stand: **Phase 1 – funktionsfähige Basisversion** (Dezember 2026). Siehe [Funktionsstand](#funktionsstand).

## Schnellstart (lokal)

Voraussetzungen: Node.js 22+, optional FFmpeg (für Videoanalyse).

```bash
cd postpilot-one
npm install
cp .env.example .env.local
npm run secret            # Ausgabe als TOKEN_ENCRYPTION_KEY in .env.local eintragen
npm run dev               # http://localhost:3000
```

Ohne `DATABASE_URL` nutzt die App automatisch ein eingebettetes PostgreSQL (PGlite) in `./data/`. Migrationen laufen beim Start automatisch (`npm run db:migrate` geht auch manuell).

Weitere Anleitungen:

| Dokument | Inhalt |
|---|---|
| [docs/INSTALLATION.md](docs/INSTALLATION.md) | Installation & Einrichtung Schritt für Schritt |
| [docs/API-EINRICHTUNG.md](docs/API-EINRICHTUNG.md) | YouTube, Pinterest, Meta, TikTok, Anthropic einrichten |
| [docs/NETCUP-ANLEITUNG.md](docs/NETCUP-ANLEITUNG.md) | **Einrichtung auf netcup-Server (Schritt für Schritt)** |
| [docs/ORACLE-ANLEITUNG.md](docs/ORACLE-ANLEITUNG.md) | Kostenlos auf Oracle Cloud einrichten |
| [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) | Bereitstellung allgemein (Docker, EU-Server, Cron) |
| [docs/MACHBARKEIT.md](docs/MACHBARKEIT.md) | Machbarkeit, Plattformfreigaben, Wettbewerb, Open Source & Lizenzen, PWA |
| [docs/ARCHITEKTUR.md](docs/ARCHITEKTUR.md) | Systemarchitektur, Datenbank, Sicherheit |
| [docs/DESIGNSYSTEM.md](docs/DESIGNSYSTEM.md) | Farben, Typografie, Komponenten, Barrierefreiheit |
| [docs/KOSTEN.md](docs/KOSTEN.md) | Übersicht laufender Kosten |
| [docs/OFFENE-PUNKTE.md](docs/OFFENE-PUNKTE.md) | Offene technische Voraussetzungen & nächste Schritte |
| [db/migrations/](db/migrations) | Datenbankmigrationen (SQL) |

## Befehle

```bash
npm run dev         # Entwicklung
npm run build       # Produktions-Build (inkl. TypeScript-Prüfung)
npm start           # Produktionsserver
npm run typecheck   # TypeScript
npm test            # Automatisierte Tests (Vitest)
npm run db:migrate  # Migrationen ausführen
npm run secret      # 32-Byte-Schlüssel erzeugen
npm run icons       # App-Icons aus public/icons/icon.svg erzeugen (Playwright)
```

## Funktionsstand

| Bereich | Stand |
|---|---|
| Registrierung/Anmeldung (scrypt, HttpOnly-Sitzung, Ratenbegrenzung) | ✅ |
| Projekte & Markenprofil (Stil, Begriffe, Hashtags, Signatur, Links, Partner, Quellen, Themen, Standard-Plattformen) | ✅ |
| Projektbezogenes Content-Gedächtnis mit Herkunft (einsehen, ändern, löschen) | ✅ |
| Dashboard (nur echte Daten) | ✅ |
| Medienupload (Datenstrom, Original unverändert, Duplikaterkennung per SHA-256, ffprobe-Metadaten) | ✅ |
| Medienbibliothek (Suche, Filter, Tags, Projektzuordnung, Löschen, Download) | ✅ |
| Content-Editor (Medien, Video-Wiedergabe, Titel, Text, Quellen, Plattformen, Stil, Entwürfe) | ✅ |
| Schnellmodus (4 Schritte → Vorschau → Bestätigung), Sprachnachricht aufnehmen | ✅ |
| Plattform-Texte: Vorlage ohne KI **oder** KI (Anthropic, mit Einwilligung) | ✅ |
| KI-Medienanalyse (Bilder/Einzelbilder, unsichere Angaben markiert) | ✅ (Transkription von Ton: offen) |
| Content-Check (Ampel, 11 Kategorien, Begründungen, Bestätigungen) | ✅ Basisversion |
| Veröffentlichungsaufträge mit Idempotenz, Status je Plattform, gezielter Neustart | ✅ |
| YouTube-Adapter (Data API v3, Resumable Upload, Token-Erneuerung) | ✅ implementiert, **ohne Live-Test** (Zugangsdaten fehlen) |
| Pinterest-Adapter (API v5, Bild-Pins) | ✅ implementiert, **ohne Live-Test** |
| Facebook, Instagram, TikTok, WhatsApp | Manuelle Übergabe (Text kopieren, Medien laden, Teilen-Funktion, Bestätigung) |
| Redaktionskalender (Tag/Woche/Monat, Filter, Verschieben geplanter Beiträge) | ✅ Basis |
| Serverseitige Planung (`/api/cron/publish`) | ✅ (externer Cron-Aufruf nötig) |
| PWA (installierbar, Teilen-Ziel unter Android) | ✅ |
| Hell/Dunkel, Deutsch, Englisch (teilweise) | ✅ |
| Datenexport, Kontolöschung, Gedächtnis löschen, Einwilligungen, Verbindungswiderruf | ✅ |
| Kooperationsmanager, Fachmodus, Kampagnen, Statistik-APIs, Creator-Webseite | Phase 2/3 |

**Wichtig:** Es wird nie ein Erfolg simuliert. „Veröffentlicht“ erscheint nur mit echter Beitrags-ID der Plattform oder nach deiner ausdrücklichen manuellen Bestätigung (gekennzeichnet als „manuell bestätigt“).

## Projektstruktur

```
postpilot-one/
├─ db/migrations/        SQL-Migrationen
├─ docs/                 Dokumentation
├─ public/               Manifest, Service Worker, Icons
├─ scripts/              Migration, Icon-Erzeugung
├─ src/
│  ├─ app/               Seiten (App Router) & API-Routen
│  │  ├─ (auth)/         Anmeldung/Registrierung
│  │  ├─ (app)/          geschützte Bereiche (8 Hauptbereiche + Beiträge)
│  │  ├─ actions/        Server-Aktionen
│  │  ├─ api/            Upload, Medien, OAuth, Cron, Export, Health
│  │  └─ legal/          Vorlagen Datenschutz/Impressum
│  ├─ components/        UI-Komponenten
│  └─ lib/               Logik: db, auth, crypto, repo, ai/, check/, media/, platforms/, publish/
└─ tests/                Vitest-Tests
```

## Lizenz

Noch nicht festgelegt (privat). Es wird kein Code aus AGPL-Projekten (z. B. Postiz) verwendet – siehe [docs/MACHBARKEIT.md](docs/MACHBARKEIT.md#open-source-komponenten-und-lizenzen).
