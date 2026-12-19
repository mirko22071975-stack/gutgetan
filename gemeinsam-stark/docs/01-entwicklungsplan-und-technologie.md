# 1. Entwicklungsplan und Technologieauswahl

## 1.1 Technologieauswahl (begründet)

| Baustein | Entscheidung | Begründung | Umkehrbar? |
|---|---|---|---|
| Oberfläche | **React 19 + TypeScript + Vite** | Gewünschte Technologien; schnell, verbreitet, gut wartbar; echtes HTML ist für Screenreader und WCAG besser geeignet als nachgebildete Oberflächen | ja |
| App-Form | **Progressive Web App** (vite-plugin-pwa) | Läuft in Browsern auf Android, iOS, Windows und macOS und ist installierbar. Später **Capacitor** für Play Store und App Store, mit demselben Code | ja |
| Backend | **Supabase** (PostgreSQL 15+, Auth, Realtime, Storage, Edge Functions) | Bringt alles Geforderte mit: echte Datenbank, Authentifizierung inkl. E-Mail-Bestätigung, passwortloser Anmeldung und 2FA (TOTP), Echtzeit, geschützten Dateispeicher und **Row-Level Security**. Die Region **EU (Frankfurt)** ist wählbar. Open Source, daher später auch selbst betreibbar (z. B. bei einem deutschen Hoster) | ja (Standard-PostgreSQL, SQL-Migrationen) |
| Berechtigungen | **Serverseitig in der Datenbank** (RLS + geprüfte SQL-Funktionen) | Jede Anfrage wird geprüft, egal ob sie aus der App, einem Skript oder einem manipulierten Client kommt. Ein bloßes Ausblenden in der Oberfläche reicht nicht und wird nicht verwendet | – |
| Suche | **PostgreSQL-Volltextsuche** (deutsch) | Läuft im gleichen Rechtesystem, keine Daten bei Drittanbietern, keine Zusatzkosten. Semantische Suche (pgvector) kommt in Phase 4 | ja |
| Moderation | **Regelbasiert im Server**, Regeln in der Datenbank anpassbar | Nachvollziehbar, datenschutzfreundlich (kein externer KI-Dienst), Fehlentscheidungen sind korrigierbar | erweiterbar |

**Warum nicht Expo/React Native?** Das bestehende Repository enthält die Expo-App „Gutgetan“. Für „Gemeinsam Stark“ wurde
ausdrücklich zuerst eine PWA gewünscht. Eine Verwaltungsoberfläche mit vielen Formularen und Tabellen ist im Web
einfacher barrierearm umzusetzen. Für die App-Stores wird die PWA mit Capacitor verpackt (Push über den
Capacitor-Push-Plugin). Die Entscheidung ist umkehrbar: Das Backend bleibt in jedem Fall gleich.

**Warum Supabase und nicht ein eigener Server?** Ein eigener Server (z. B. Node.js + PostgreSQL) wäre ebenfalls möglich,
er verlangt aber deutlich mehr Eigenentwicklung bei Authentifizierung, Echtzeit und Dateispeicher. Gerade die
Authentifizierung ist sicherheitskritisch. Supabase ist quelloffen. Ein späterer Wechsel zu Supabase-Selbstbetrieb
in Deutschland ist ohne Umbau der App möglich.

> ⚠️ **Entscheidung des Gründers erforderlich:** Supabase Inc. ist ein US-Unternehmen. Die Daten liegen bei Wahl der
> Region Frankfurt in der EU, trotzdem ist ein Auftragsverarbeitungsvertrag nötig, und die US-Bezüge müssen rechtlich
> bewertet werden. Die Alternative ist der Selbstbetrieb von Supabase bei einem deutschen Hoster. Dafür sind mehr Wartung
> und technische Verantwortung nötig. Siehe [Kosten](07-kosten.md) und [Offene Fragen](10-offene-fragen-gruender.md).

## 1.2 Entwicklungsphasen

### Phase 1 – Sichere Grundversion ✅ (dieser Stand)
Architektur, Datenbank, Registrierung, E-Mail-Bestätigung, Bot-Schutz, Freischaltung, Rollen und Rechte,
Gründer-Account, Verwaltung, 46 Gruppen, Gruppenchats in Echtzeit, zentrale Ankündigungen, Moderation,
Sicherheitszentrale, responsive PWA, Energiesparmodus.

**Vor dem ersten Test mit echten Personen noch nötig:** Supabase-Projekt anlegen, eigenen E-Mail-Versand (SMTP)
einrichten, Echtzeit und E-Mail-Abläufe am echten System prüfen, Gründer-Account einrichten, erste geschlossene
Testphase mit 5–10 eingeweihten Personen.

### Phase 2 – Wissensplattform
Datei-Upload (Bilder, PDF, Dokumente, Sprachnachrichten, Videos) mit Typ- und Größenprüfung und **Virenscan**
(z. B. ClamAV als eigener Dienst, Freigabe erst nach Scan: `scan_status = clean`, schon in der Datenbank vorbereitet).
Dazu: Medienübersicht je Gruppe, Wissensbibliothek mit redaktioneller Freigabe, Kennzeichnung und Prüfstatus,
Duplikaterkennung über Prüfsumme bzw. normalisierte URL, Volltextsuche in PDFs, Suchfilter nach Inhaltstyp,
Umfragen, Linkvorschau mit SSRF-Schutz.

### Phase 3 – Erweiterte Community-Funktionen
Private Nachrichten mit Kontaktanfrage und gegenseitiger Zustimmung. Ende-zu-Ende-Verschlüsselung wird geprüft,
z. B. über das Signal-Protokoll bzw. MLS. Weiter: Buddy-Suche, Veranstaltungskalender mit Kalenderexport,
regionale Selbsthilfe-Suche, Push-Benachrichtigungen (Web Push, später nativ), Tages- und Wochenzusammenfassung,
Online-Status und Lesebestätigungen gemäß Privatsphäre-Einstellungen.

### Phase 4 – Intelligente Funktionen
Semantische Suche (pgvector) zunächst nur über freigegebene Bibliotheksinhalte. Ein KI-Wissensassistent mit Quellenangaben,
bevorzugt mit einem in der EU oder selbst betriebenen Modell. Erweiterte Spam-Erkennung.

### Phase 5 – Veröffentlichung
Funktions-, Sicherheits- (Penetrationstest), Datenschutz- und Barrierefreiheitsprüfung, geschlossene Testphase,
App-Store-Vorbereitung, Produktivbetrieb.

## 1.3 Nächster Entwicklungsschritt

1. ✅ Entscheidung des Gründers: **eigener Server in Deutschland** (Supabase im Selbstbetrieb). Einrichtung in Skripten festgehalten und im Test vollständig durchgespielt ([Kapitel 11](11-eigener-server.md)).
2. Betreuende Person benennen, Server und Domain bestellen, Einrichtung nach Kapitel 11 durchführen.
3. Ende-zu-Ende-Test auf dem echten Server mit echter Domain, echtem Postfach und zwei Handys.
4. Beginn Phase 2: Datei-Upload mit Virenscan und Medienübersicht.
