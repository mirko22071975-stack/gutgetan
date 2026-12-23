# Offene technische Voraussetzungen & nächste Schritte

## Entscheidungen, die Mirko treffen muss (kostenpflichtig / Zugangsdaten / Sicherheit)

| # | Punkt | Warum nötig |
|---|---|---|
| 1 | Hosting-Anbieter + Domain – **Stand 23.12.2026:** Der netcup-Server 62.83.192.46 ist für „Gemeinsam Stark“ reserviert (Entscheidung Mirko). PostPilot One braucht einen eigenen Server; dort nicht installieren, sonst Konflikt um Ports 80/443 | Öffentliche HTTPS-Instanz ist Voraussetzung für alle Plattform-Prüfungen (Google, Meta, TikTok, Pinterest) |
| 2 | Datenbank: eigener PostgreSQL auf dem Server oder Supabase (EU) | Produktion nicht mit PGlite (nur ein Prozess, nur für Entwicklung) |
| 3 | KI-Anbieter (optional): Anthropic-API-Schlüssel + Ausgabenlimit | Ohne Schlüssel arbeitet die App mit Vorlagen ohne KI |
| 4 | Entwicklerkonten: Google Cloud (YouTube), Pinterest, später Meta, TikTok | Eigene Zugangsdaten nötig, Einrichtung siehe [API-EINRICHTUNG.md](API-EINRICHTUNG.md) |
| 5 | Datenschutzerklärung, Impressum, AV-Verträge | rechtliche Prüfung (Vorlagen sind als VORLAGE gekennzeichnet) |
| 6 | Bezahlte Tarife | bewusst **nicht** umgesetzt; Tarifstruktur nur vorbereitet |

## Technisch noch nicht umgesetzt (ehrlicher Stand)

- **YouTube- und Pinterest-Adapter** sind nach offizieller Dokumentation gebaut und mit Tests der Auftragslogik abgesichert, aber **noch nicht live mit echten Konten getestet** (es lagen keine Zugangsdaten vor). Erster Live-Test mit einem Testkanal / Test-Board ist der nächste Schritt.
- **YouTube**: Ohne Google-Audit werden Uploads unverifizierter Projekte privat gesetzt; Kontingent begrenzt.
- **Pinterest**: Im „Trial“-Zugang sind Pins nur für den Ersteller sichtbar, bis „Standard“ freigeschaltet ist.
- **Instagram, Facebook, TikTok**: aktuell **manuelle Übergabe** (Text kopieren, Datei laden, Teilen-Menü, danach Link bestätigen). API-Adapter erst nach App Review/Audit; Instagram verlangt öffentlich abrufbare Medien-URLs → benötigt signierte, zeitlich begrenzte Medienlinks (noch offen).
- **WhatsApp-Status**: kein offizieller API-Weg → bleibt manuell.
- **Transkription** von Sprachnotizen/Videos: Aufnahme ist möglich, Umwandlung in Text noch nicht (Anbieter-Entscheidung offen: lokal mit Whisper oder Cloud).
- **Medienkonvertierung** (Formatwandlung, Komprimierung mit Zustimmung) über FFmpeg: Prüfung vorhanden, Konvertierung noch nicht.
- **Medienspeicher S3** (für mehrere Server/Skalierung) noch nicht umgesetzt; aktuell lokales Volume.
- **Hintergrund-Worker** mit Warteschlange und automatischen Wiederholungen mit Backoff (Phase 2); aktuell manueller „Erneut versuchen“-Knopf + Cron.
- **Statistiken der Plattformen** (Reichweite, Aufrufe) noch nicht abgerufen → in der App als „nicht verfügbar“ gekennzeichnet.
- **iOS**: Das Teilen-Menü der installierten PWA wird von iOS nicht unterstützt (Web Share Target); dort Upload über die App.
- **Englische Oberfläche** nur teilweise übersetzt.
- **Passwort vergessen / E-Mail-Bestätigung / 2-Faktor**: benötigt einen E-Mail-Versanddienst (Entscheidung offen).

## Phase 2 (geplant)

Kampagnen-Ansicht, Kooperationsmanager (Partner, Fristen, Kennzeichnung), Fachmodus mit Quellenverwaltung (Studientyp, Evidenzhinweis), Meta-/TikTok-Adapter nach Prüfung, Plattform-Statistiken, Worker/Queue, S3, Transkription, Medienkonvertierung, LinkedIn/Threads/Bluesky/Telegram.

## Phase 3 (geplant)

Creator-Website, Teams/Business-Funktionen mit Rollen, Bezahl-Tarife (nur nach Freigabe), native Apps über Capacitor, Snapchat.
