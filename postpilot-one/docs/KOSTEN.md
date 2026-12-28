# Übersicht laufender Kosten

Alle Preise sind Richtwerte (Stand 12/2026) und **vor Vertragsabschluss beim Anbieter zu prüfen**. In der App ist **kein kostenpflichtiger Dienst** voreingestellt: Standard ist „ohne KI“ und eingebettete Datenbank.

| Posten | Kostenlos möglich? | Typische Kosten | Hinweis |
|---|---|---|---|
| Hosting (Server für Next.js + FFmpeg) | eingeschränkt | kleiner EU-VPS ca. 5–10 €/Monat | dauerhaft laufender Node-Prozess nötig (Uploads, Cron) |
| Datenbank PostgreSQL | ja (auf demselben VPS oder Supabase Free) | Supabase Pro ab ca. 25 $/Monat | Supabase Free pausiert inaktive Projekte |
| Medienspeicher | ja (VPS-Festplatte) | S3-kompatibel ca. 0,01–0,03 €/GB/Monat | Videos brauchen viel Platz; Aufbewahrung planen |
| Backups | – | ca. 1–5 €/Monat | Datenbank + Medien, verschlüsselt, extern |
| Domain + TLS | TLS kostenlos (Let’s Encrypt) | Domain ca. 10–20 €/Jahr | für App-Prüfungen der Plattformen nötig |
| YouTube Data API | ja | 0 € (Kontingent) | Audit für mehr Kontingent/öffentlich |
| Pinterest API | ja | 0 € | – |
| Meta (Facebook/Instagram) | ja | 0 € | App Review, Business-Verifizierung |
| TikTok Content Posting API | ja | 0 € | Audit |
| KI: Anthropic Claude (optional) | nein | nutzungsabhängig, siehe unten | Ausgabenlimit in der Console setzen |
| Transkription (Phase 2, optional) | lokal möglich (z. B. Whisper auf eigenem Server) | Cloud-Anbieter nutzungsabhängig | Anbieterwahl offen |
| Native Apps (Phase 3) | – | Apple Developer 99 $/Jahr, Google Play 25 $ einmalig | nur für Store-Veröffentlichung |

## KI-Kosten grob abgeschätzt

Listenpreise laut Anthropic (je 1 Mio. Token, Eingabe/Ausgabe): Claude Opus 5.5 4 $/20 $, Claude Sonnet 5.5 2 $/10 $, Claude Haiku 5.5 0,10 $/0,50 $.
Eine Texterstellung für 3–6 Plattformen braucht grob 3.000 Eingabe- und 2.000 Ausgabetoken (abhängig von Gedächtnisumfang und Textlänge):

| Modell | ca. pro Erstellung | 300 Erstellungen/Monat |
|---|---|---|
| Opus 5.5 (Standard) | ~0,05 $ | ~15 $ |
| Sonnet 5.5 | ~0,03 $ | ~8 $ |
| Haiku 5.5 | ~0,002 $ | ~0,50 $ |

Bildanalyse kostet zusätzlich (Bilder zählen als Eingabetoken). Das sind Schätzungen – die tatsächlichen Werte über die Nutzungsübersicht der Console prüfen. Modellwechsel über `ANTHROPIC_MODEL`; vorher die Textqualität mit echten Beispielen vergleichen.

## Empfehlung für den Start (günstig)

1 EU-VPS mit Docker (App + PostgreSQL + Medien-Volume) + externes Backup + eigene Domain: **ca. 10–20 € im Monat**, KI optional zusätzlich nach Verbrauch. Entscheidung über Anbieter bitte vor der Einrichtung gemeinsam treffen.
