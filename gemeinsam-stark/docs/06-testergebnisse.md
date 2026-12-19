# 6. Testergebnisse

**Stand:** 19.12.2026 · ausschließlich fiktive Testkonten und synthetische Testnachrichten.

## 6.1 Testumgebung – was die Tests aussagen und was nicht
- **Datenbanktests** (`npm run test:db`): Sie laufen gegen ein **echtes PostgreSQL 16** mit allen Migrationen.
  Das Supabase-Schema `auth` (Nutzer, `auth.uid()`, JWT-Claims inkl. 2FA-Stufe) und ein Ausschnitt von `storage` sind
  nachgebildet. Jede Anfrage läuft wie bei Supabase unter der Rolle `authenticated` mit aktiver Row-Level Security.
  Diese Tests prüfen die **gesamte Sicherheits- und Berechtigungslogik**.
- **Oberflächentests** (`npm run test:ui`): Sie laufen in einem echten Chromium, die Serverantworten sind aber
  **simuliert**. Sie prüfen Darstellung und Bedienbarkeit, **nicht** das Zusammenspiel mit dem echten Server.
- **Servertests** (`tests/server/`, Stand 19.12.2026): Sie laufen gegen eine **vollständige, selbst betriebene
  Supabase-Installation** (Docker, eingerichtet mit `betrieb/installieren.sh`) in einem echten Browser. Geprüft werden:
  echte Bestätigungs-Mails über ein Test-Postfach, Zwei-Faktor-Anmeldung, Live-Chat zwischen zwei Browsern,
  Zeitsteuerung, Konto-Löschung, gesperrte Schnittstellen sowie Sicherung und Wiederherstellung.
  Einzelheiten in [Kapitel 11.10](11-eigener-server.md#1110-was-getestet-wurde-und-was-nicht).
- **Noch nicht geprüft:** Zustellung über das echte Mail-Postfach, echtes HTTPS-Zertifikat, Absicherung eines echten
  Ubuntu-Servers (Firewall, SSH), Datei-Upload in den Storage, Zwei-Faktor mit einer echten Authenticator-App
  (im Test wurde der Code programmgesteuert berechnet).

## 6.2 Ergebnisse nach Testkatalog

| Nr. | Szenario | Ergebnis | Art |
|---|---|---|---|
| 1 | Neues Mitglied sieht vor Freischaltung nichts | ✅ bestanden | DB |
| 2 | Automatisierte Mehrfachregistrierung | ✅ bestanden: Konten werden ab dem Grenzwert markiert und protokolliert; Honeypot, identische Anträge, Einladungslimits. ⚠️ Die Rate-Limits von Supabase Auth selbst sind noch nicht geprüft | DB |
| 3 | Identische Aktienwerbung in vielen Gruppen | ✅ bestanden: eindeutige Werbung wird sofort zurückgehalten; die 3. identische Nachricht ebenfalls, als Spamfall mit hoher Dringlichkeit; danach strengere Frequenzgrenze; **keine** automatische Sperre; legitime Sätze über Medikamente oder Supplements bleiben unbeanstandet | DB |
| 4 | Gruppen-Admin verwaltet fremde Gruppe | ✅ bestanden: abgewiesen (Texte, Anfragen, Rollen, Entfernen, Gruppendaten) | DB |
| 5 | Ankündigung nur in ausgewählten Gruppen | ✅ bestanden | DB |
| 6 | Mehrfachauswahl ohne Doppelungen | ✅ bestanden (auch erneutes Veröffentlichen wird verhindert) | DB |
| 7 | PDF-Upload erscheint in der Gruppenbibliothek | ⏳ **nicht umgesetzt** (Phase 2) | – |
| 8 | Suche über alle berechtigten Gruppen | ✅ bestanden (Nachrichten und Gruppen; Dateien erst ab Phase 2) | DB |
| 9 | Suche in geschützter Gruppe | ✅ bestanden: keine Treffer, auch nicht mit Gruppenfilter oder direkter Abfrage | DB |
| 10 | Spracheingabe korrigierbar vor dem Absenden | ⚠️ umgesetzt (der erkannte Text landet im Suchfeld), **nicht automatisiert testbar** und manuell noch nicht geprüft | – |
| 11 | Gelöschter Beitrag nicht mehr im Suchindex | ✅ bestanden (Text und Index leer; auch bei Entfernung durch die Moderation) | DB |
| 12 | Gesperrter Spam-Account | ✅ bestanden; Überprüfungsantrag bleibt möglich | DB |
| 13 | Geschützte Datei per direkter URL | ✅ teilweise: Speicher-Richtlinien getestet (Hochladen nur mit Recht, Lesen nur freigeschaltet). ⚠️ Der Abruf über die echte Supabase-Storage-URL ist noch nicht geprüft | DB |
| 14 | Meldung erzeugt Vorgang | ✅ bestanden (zuständige Gruppenleitung und Moderation sehen ihn, Mitglieder nicht) | DB |
| 15 | Bedienung im Energiesparmodus | ✅ bestanden (reduzierte Startseite, größere Schrift) | UI |
| 16 | Selbst-Hochstufung per manipulierter Anfrage | ✅ bestanden: direkte Änderungen auf Datenbankebene verboten; Rollenfunktionen nur für den Gründer; Gründer geschützt | DB |
| 17 | Admin liest keine privaten Nachrichten | ⏳ **nicht anwendbar**, private Nachrichten folgen in Phase 3 | – |
| 18 | Zugriff endet nach Verlassen der Gruppe | ✅ bestanden (auch eigene zurückgehaltene Beiträge; Entfernte können nicht selbst zurück) | DB |
| 19 | Verdächtige Datei nicht ungeprüft freigegeben | ✅ auf Datenbankebene (nur `scan_status = clean` sichtbar). ⏳ Der Virenscanner selbst folgt in Phase 2 | DB |
| 20 | Kleiner Bildschirm ohne Darstellungsfehler | ✅ bestanden bei 320 px auf 8 Seiten. Der Test fand und behob 4 echte Überlauf-Fehler | UI |
| 21 | U18-Gruppe nicht aktivierbar | ✅ bestanden (auch nicht per direkter Datenbankänderung) | DB |
| 22 | Wiederherstellung aus Backup | ✅ bestanden: verschlüsselte Sicherung → Server komplett gelöscht → Neuinstallation → Wiederherstellung; alle Zahlen identisch, Anmeldung und Live-Chat funktionieren | DB + Server |

**Zusätzlich getestet:** 2FA-Pflicht für Verwaltung; Rückfrage-Ablauf bei Anträgen; Einladungslinks; Profile nur bei
gemeinsamer Gruppe; E-Mails für Mitglieder nicht abrufbar; Datenexport; keine Nachrichtentexte in Sicherheitsprotokollen;
Kontolöschung entfernt eigene Texte; interne Prüffunktionen nicht über die API erreichbar.

**Gesamt:** 50 von 50 Datenbanktests, 8 von 8 Oberflächentests und 7 von 7 Servertests bestanden (Servertests dreimal hintereinander).

## 6.3 Während der Tests gefundene und behobene Fehler
1. Wer eine Gruppe verlassen hatte, sah dort noch die eigenen zurückgehaltenen Beiträge. → behoben
2. Über die Ankündigungsgruppe (in der alle sind) waren alle Profile füreinander sichtbar. → Die Ankündigungsgruppe zählt nicht mehr als gemeinsame Gruppe.
3. Ehemalige Gruppenmitglieder blieben über die alte Gruppe sichtbar. → nur noch aktuelle Mitgliedschaften
4. Prüffunktionen wie „Ist Person X in Gruppe Y?“ wären über die API abfragbar gewesen. → ins nicht veröffentlichte Schema `private` verschoben
5. Kopfzeile, Formulargruppen, Kontrollkästchen-Texte und lange Überschriften liefen bei 320 px über. → behoben
6. Der Link „Verwaltung“ hatte zu wenig Kontrast in der Kopfzeile. → behoben
7. **Geplante Ankündigungen wurden nie veröffentlicht** (Zeitsteuerung scheiterte an der Rechteprüfung). Erst der Servertest
   hat das aufgedeckt. → behoben in Migration `…05`; zusätzlich wird nicht veröffentlicht, wenn das Recht inzwischen entzogen wurde
8. Chat-Nachrichten konnten beim Verbindungsaufbau oder nach einem Verbindungsabbruch verloren gehen. → Der Chat holt sie jetzt nach
9. Bei einer ungültigen E-Mail-Adresse erschien nur eine allgemeine Fehlermeldung. → verständlicher Hinweis
10. Installationsskript: Dateirechte und Webserver-Ordner nach Aktualisierung. → behoben (siehe Kapitel 11.10)

## 6.4 Manuelle Prüfungen vor dem Start (offen)
- Screenreader-Test (TalkBack, VoiceOver, NVDA) und Tastaturbedienung aller Verwaltungsseiten
- WCAG-2.2-AA-Prüfung, idealerweise mit betroffenen Personen (Fatigue, Brain Fog)
- Ende-zu-Ende-Ablauf auf dem **echten** Server mit echter Domain und echtem Postfach, auf zwei echten Handys
- Penetrationstest bzw. externes Sicherheits-Review

Bildschirmfotos der Oberflächentests: [`docs/bilder/`](bilder/).
