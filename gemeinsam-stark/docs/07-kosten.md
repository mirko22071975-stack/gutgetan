# 7. Kosten und langfristiger Betrieb

> **Alle Beträge sind Schätzungen.** Die Supabase-Werte stammen aus Sekundärquellen (Stand Herbst 2026) und
> müssen vor einer Entscheidung auf supabase.com/pricing geprüft werden. Supabase rechnet in US-Dollar ab
> (Umrechnung hier grob 1 USD ≈ 0,92 €). Es gibt keine Werbung, keine In-App-Käufe und kein Pflicht-Abo für Mitglieder.

## 7.0 Gewählt: eigener Server in Deutschland (Stand 19.12.2026)

| Posten | pro Monat (Schätzung) |
|---|---|
| Server 4 vCPU / 8 GB RAM / 80 GB SSD, Rechenzentrum in Deutschland | ca. 10–40 € |
| Speicherplatz für eine zweite Sicherungskopie | ca. 3–5 € |
| Domain und Mail-Paket (SMTP für Bestätigungs-Mails) | ca. 1–5 € |
| **Summe** | **ca. 15–50 €** |

- Bis einige tausend Mitglieder reicht voraussichtlich derselbe Server. Gemessen wurden ca. 1,1 GB RAM im Ruhezustand.
  Bei 5.000–10.000 aktiven Mitgliedern ist ein größerer Server nötig (grob das Doppelte).
- **Serverpreise sind 2026 bei mehreren Anbietern deutlich gestiegen** (u. a. wegen der Speicherpreise). Einzelne
  kleine Tarife wurden eingestellt. Deshalb vor der Bestellung aktuelle Angebote vergleichen; die Spanne ist bewusst weit.
- **Kein eigener E-Mail-Dienst und kein CAPTCHA-Dienst nötig.** Das Postfach des Hosters genügt.
- **Nicht in Euro sichtbar, aber entscheidend:** ca. 1 Stunde pro Woche Betreuung durch eine technisch versierte Person.
- Quellen zur Preisentwicklung (Sekundärquellen, vor Entscheidung beim Anbieter prüfen):
  [Cloudtally – Hetzner-Preise](https://cloudtally.eu/hetzner-cloud-prices),
  [Northflank – Preiserhöhungen 2026](https://northflank.com/blog/hetzner-cloud-server-price-increases),
  [hosting-tutorials – Preiserhöhungen 2026](https://www.hosting-tutorials.com/articles/hosting-price-increase-2026).

Die folgenden Abschnitte beschreiben zum Vergleich die Alternative **Supabase Cloud**.

## 7.1 Grundlagen der Alternative (Supabase Pro, laut Quellen)
- 25 USD pro Monat und Organisation, darin 10 USD Guthaben für Rechenleistung (eine „Micro“-Instanz)
- enthalten: 100.000 aktive Nutzer pro Monat, 8 GB Datenbank pro Projekt, 250 GB Datenübertragung
- darüber: Datenbank ca. 0,125 USD pro GB und Monat, Datenübertragung ca. 0,09 USD pro GB
- Kostenobergrenze (Spend Cap) standardmäßig aktiv
- Der **Gratis-Tarif ist für den Betrieb ungeeignet:** Projekte pausieren bei Inaktivität, und es gibt keine Backups.

## 7.2 Annahmen
- Ein Mitglied schreibt im Schnitt 40 Nachrichten pro Monat; eine Nachricht belegt mit Index etwa 1,5 KB.
- Dateien ab Phase 2: etwa 20 MB pro Mitglied und Jahr (Bilder, PDFs). Videos besser verlinken statt hochladen.
- Gleichzeitig online sind etwa 10 % der Mitglieder.
- E-Mails: Bestätigung, Anmeldelinks und Zusammenfassungen, etwa 3 pro Mitglied und Monat.

| Mitglieder | Nachrichten/Monat | Datenbankzuwachs/Jahr | Dateien/Jahr (ab Phase 2) | gleichzeitig online |
|---|---|---|---|---|
| 100 | 4.000 | ~0,1 GB | ~2 GB | ~10 |
| 500 | 20.000 | ~0,4 GB | ~10 GB | ~50 |
| 1.000 | 40.000 | ~0,7 GB | ~20 GB | ~100 |
| 5.000 | 200.000 | ~3,6 GB | ~100 GB | ~500 |
| 10.000 | 400.000 | ~7 GB | ~200 GB | ~1.000 |

## 7.3 Laufende Kosten pro Monat (Schätzung)

| Posten | 100 | 500 | 1.000 | 5.000 | 10.000 |
|---|---|---|---|---|---|
| Supabase (Datenbank, Auth, Echtzeit, Speicher, Backups täglich) | 23 € | 23 € | 23–35 € | 60–120 € | 120–250 € |
| E-Mail-Versand (EU-Anbieter, z. B. mit Gratiskontingent) | 0 € | 0–10 € | 0–15 € | 15–30 € | 25–50 € |
| Webhosting der App (statisch, EU) | 0–5 € | 0–5 € | 0–5 € | 5–10 € | 5–20 € |
| Virenscan-Dienst (kleiner EU-Server, ab Phase 2) | 5 € | 5 € | 5 € | 10 € | 10–20 € |
| Eigene verschlüsselte Zusatz-Backups (EU-Speicher) | 1 € | 1 € | 2 € | 5 € | 10 € |
| Domain (umgelegt) | 1–2 € | 1–2 € | 1–2 € | 1–2 € | 1–2 € |
| **Summe (ohne KI)** | **≈ 30–35 €** | **≈ 30–45 €** | **≈ 35–65 €** | **≈ 95–175 €** | **≈ 170–350 €** |
| Optional: KI-Wissensassistent (Phase 4) | – | – | 10–50 € | 50–200 € | 100–400 € |
| Optional: Point-in-Time-Recovery (Supabase-Zusatz, Preis prüfen) | – | – | – | ggf. ~100 € | ggf. ~100 € |

Die Spannen bei 5.000 und 10.000 Mitgliedern entstehen vor allem durch eine größere Recheninstanz, mehr
gleichzeitige Echtzeit-Verbindungen und die Datenübertragung von Bildern.

**Spracherkennung:** 0 €. Sie läuft über das Gerät bzw. den Browser, ohne eigenen Dienst.

## 7.4 Einmalige Kosten (Schätzung)

| Posten | Betrag |
|---|---|
| Google-Play-Entwicklerkonto | 25 USD einmalig |
| Apple-Developer-Programm | 99 USD **pro Jahr** |
| Rechtliche Prüfung (Datenschutzerklärung, Nutzungsbedingungen, DSFA, AVV) | stark abhängig vom Anbieter, grob 500–3.000 € |
| Externer Sicherheitstest (Penetrationstest) vor dem großen Start | grob 2.000–8.000 €; günstiger über ehrenamtliche oder Hochschul-Kooperationen |
| Domain (Registrierung) | 10–20 € pro Jahr |

## 7.5 Alternative: Selbstbetrieb in Deutschland
Supabase läuft auch selbst betrieben (Docker), z. B. auf einem Server eines deutschen Hosters für etwa 15–40 € pro Monat.
Das ist datenschutzrechtlich einfacher, weil kein US-Anbieter beteiligt ist. Dafür sind Updates, Backups, Überwachung
und Sicherheit eigene Aufgaben: grob 4–8 Stunden pro Monat für eine technisch versierte Person. Empfehlung: mit
Supabase Cloud (EU) starten und den Wechsel vorbereiten, wenn die Community wächst oder die rechtliche Prüfung es nahelegt.

## 7.6 Quellen (vor Entscheidung prüfen)
- [Supabase – Pricing (offiziell)](https://www.supabase.com/pricing) · [Markdown-Fassung](https://supabase.com/pricing.md)
- [Activepieces: Supabase Pricing – Free Tier, Pro, Egress](https://www.activepieces.com/blog/supabase-pricing-free-tier-limits-pro-costs-egress)
- [Schematic: Supabase Pricing](https://schematichq.com/blog/supabase-pricing)
- [Neon: Launch Plan vs. Supabase Pro](https://neon.com/guides/neon-launch-plan-vs-supabase-pro-plan)

## 7.7 Kostenbremsen
- Spend Cap aktiv lassen, Kostenwarnungen einrichten.
- Bilder beim Hochladen verkleinern (Phase 2), Videos als Link statt als Datei.
- Keine kostenpflichtigen Drittanbieter ohne Entscheidung des Gründers.
