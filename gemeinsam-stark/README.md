# Gemeinsam Stark

**Dein Netzwerk. Dein Wissen. Deine Gemeinschaft.**

Geschützte Community-App für die Selbsthilfe-Community „Gemeinsam Stark“ (Gründer: Mirko Niederprüm) –
für chronisch kranke Menschen, Menschen mit Long Covid und ME/CFS, Angehörige und Selbsthilfegruppen.
Ziel ist der schrittweise, freiwillige Umzug der bestehenden 46 WhatsApp-Gruppen auf eine unabhängige Plattform.

> **Stand: Phase 1 (sichere Grundversion), Entwicklungsstand – noch nicht produktiv.**
> Vor dem öffentlichen Start fehlen: Supabase-Projekt, Betreiberstruktur, rechtliche Prüfung, Sicherheits- und
> Barrierefreiheitsprüfung (siehe [docs/10-offene-fragen-gruender.md](docs/10-offene-fragen-gruender.md)).

## Was es gibt

| Bereich | Stand |
|---|---|
| Registrierung mit E-Mail-Bestätigung, Passwort oder Anmeldelink | ✅ umgesetzt (Supabase Auth) |
| Aufnahmefragen, Status „Freischaltung ausstehend“, persönliche Freischaltung, Rückfragen, Ablehnung, „verdächtig“ | ✅ umgesetzt und getestet |
| Bot-/Spam-Schutz: Registrierungswellen, Wegwerf-Adressen, Honeypot, identische Anträge, Einladungslinks, Nachrichtenfrequenz, gruppenübergreifende Massennachrichten, Anfangsbeschränkungen, regelbasierte Inhaltsprüfung | ✅ umgesetzt und getestet |
| Rollen (Gründer, Community-Admin, Gruppen-Admin, Moderation, Mitglied, neues Mitglied) mit individuellen Rechten, serverseitig geprüft | ✅ umgesetzt und getestet |
| Zwei-Faktor-Pflicht für Verwaltungsfunktionen | ✅ umgesetzt (Serverprüfung getestet, App-Einrichtung per Authenticator-App) |
| Gründerschutz und abgesicherte Übertragung der Gründerrolle | ✅ umgesetzt und getestet |
| 46 Gruppen in 6 Kategorien, vollständig bearbeitbar (umbenennen, verschieben, zusammenführen, archivieren, Logos) | ✅ umgesetzt |
| Echtzeit-Gruppenchat: Text, Antworten/Zitate, Bearbeiten, Löschen, Reaktionen, Anheften, Merken, Melden, Vorlesen, Stummschalten, Verlassen | ✅ umgesetzt (Echtzeit erst mit echtem Supabase-Projekt prüfbar) |
| Zentrale Ankündigungen / Multi-Gruppen-Posting mit Vorschau, Planung, Entwurf, Bearbeiten, Zurückziehen, Status je Gruppe, ohne Doppelungen | ✅ umgesetzt und getestet |
| Sicherheits- und Moderationszentrale, Gründer-Dashboard | ✅ umgesetzt |
| Gruppenübergreifende Volltextsuche (Nachrichten, Ankündigungen, Gruppen) mit Berechtigungsprüfung | ✅ Vorabversion, getestet |
| Spracheingabe (freiwillig, mit Transparenzhinweis), Vorlesen, Energiesparmodus, Hell/Dunkel/reizarm/Kontrast, Schriftgröße | ✅ umgesetzt |
| Installierbare PWA | ✅ umgesetzt |
| Bilder, Sprachnachrichten, Dokumente, Umfragen, Wissensbibliothek | ⏳ Phase 2 |
| Private Nachrichten, Buddy-Suche, Veranstaltungen, Push | ⏳ Phase 3 |
| Semantische Suche, KI-Wissensassistent | ⏳ Phase 4 |

## Schnellstart (Entwicklung)

```bash
cd gemeinsam-stark
npm install
cp .env.example .env      # Supabase-URL und öffentlichen anon-Schlüssel eintragen
npm run dev               # http://localhost:5173
npm run test:db           # 50 Datenbank- und Sicherheitstests (lokales PostgreSQL nötig)
npm run test:ui           # Oberflächentests im Browser (simuliertes Backend)
npm run build:demo        # Demo-Version nach dist-demo/ (ohne Server, erfundene Daten)
npm run test:demo         # Rundgang durch die Demo: alle Seiten, alle Rollen
```

### Demo-Version

`npm run build:demo` baut eine klickbare Demo, die **ohne Server** läuft: Ein nachgebildeter Server
(`src/demo/`) beantwortet alle Anfragen im Browser. Alle Personen und Inhalte sind erfunden, nichts
wird gespeichert oder verschickt; Neuladen setzt alles zurück. Über die gelbe Leiste lässt sich die
Sicht wechseln (Mitglied, Gründer/Verwaltung, neu registriert, abgemeldet).

Wichtig: Die Sicherheitsregeln (Row-Level Security, Rechteprüfung, Zwei-Faktor-Pflicht) gelten
verbindlich **nur auf dem echten Server**. In der Demo sind sie vereinfacht nachgebildet – die Demo
ist zum Anschauen gedacht, nicht als Nachweis der Sicherheit. Die normale App enthält keinen
Demo-Code (die Demo-Bausteine werden über den Platzhalter `src/demo-aus/` ersetzt; geprüft per
Suche im fertigen Paket).

## Dokumentation

1. [Entwicklungsplan und Technologieauswahl](docs/01-entwicklungsplan-und-technologie.md)
2. [Datenmodell](docs/02-datenmodell.md)
3. [Sicherheits- und Berechtigungskonzept](docs/03-sicherheit-und-berechtigungen.md)
4. [Datenschutz und Jugendschutz](docs/04-datenschutz-und-jugendschutz.md)
5. [Installation, Konfiguration, Wartung, Veröffentlichung](docs/05-installation-und-betrieb.md)
6. [Testergebnisse](docs/06-testergebnisse.md)
7. [Kosten und Betrieb](docs/07-kosten.md)
8. [Umzug von WhatsApp](docs/08-whatsapp-umzug.md)
9. [Offene Fragen und benötigte Angaben des Gründers](docs/10-offene-fragen-gruender.md)
10. [**Betrieb auf eigenem Server in Deutschland** (gewählte Betriebsform)](docs/11-eigener-server.md)

## Projektstruktur

```
gemeinsam-stark/
├── supabase/
│   ├── migrations/      Datenbankschema, Serverlogik, Row-Level Security, Speicher
│   ├── functions/       Edge Functions (Kontolöschung)
│   └── seed.sql         46 Gruppen, Kategorien, Prüfregeln, Entwürfe der Rechtstexte
├── src/
│   ├── lib/             Supabase-Anbindung, Anmeldung, Fehlertexte, Typen
│   ├── demo/            Nachgebildeter Server + erfundene Daten (nur Demo-Version)
│   ├── demo-aus/        Leere Platzhalter, damit die echte App keinen Demo-Code enthält
│   ├── components/      Layout, Bausteine
│   └── pages/           Bildschirme (Start, Chats, Suche, Wissen, Profil, Verwaltung …)
├── tests/
│   ├── db/              Sicherheits- und Berechtigungstests gegen echtes PostgreSQL
│   ├── ui/              Oberflächentests (Playwright)
│   ├── demo/            Rundgang durch die Demo-Version
│   └── server/          Ende-zu-Ende-Tests gegen einen echten, selbst betriebenen Server
├── betrieb/            Eigener Server: Installation, Absicherung, Sicherung, Wiederherstellung, Zustandsprüfung
├── public/              PWA-Symbole (vorläufig – Originallogo folgt)
└── docs/                Dokumentation und Bildschirmfotos
```
