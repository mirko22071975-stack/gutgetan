# 10. Offene Fragen, benötigte Angaben und Risiken

## A. Entscheidungen des Gründers (Datenschutz, Sicherheit, Kosten, Betrieb)
1. **Hosting:** Supabase Cloud, Region Frankfurt (ca. 25 USD pro Monat, US-Anbieter mit EU-Speicherort), oder Selbstbetrieb bei einem deutschen Hoster (mehr Aufwand)? → Kapitel 1 und 7
2. **Betreiberstruktur:** Wer ist rechtlich verantwortlich (Privatperson, Verein, gemeinnützige Gesellschaft)? Ohne diese Festlegung gibt es weder Impressum noch Datenschutzerklärung und keinen Start.
3. **E-Mail-Dienst** für Bestätigungs-Mails (EU-Anbieter empfohlen).
4. **CAPTCHA:** Keines (derzeit: E-Mail-Bestätigung, persönliche Freischaltung und Erkennungsregeln), hCaptcha oder Cloudflare Turnstile (beide mit US-Bezug)? Empfehlung: zunächst ohne und nur bei Problemen nachrüsten.
5. **Registrierungsmodus zum Start:** „offen mit Freischaltung“ oder „nur mit Einladungslink“? Empfehlung für den Umzug: nur mit Einladung.
6. **Löschfristen** (Vorschlag in Kapitel 4).
7. **Domain**, z. B. `gemeinsam-stark.de`: Verfügbarkeit prüfen, Markenrechte beachten.

## B. Benötigte Angaben und Materialien
- Logo „Gemeinsam Stark“ (SVG oder PNG, mindestens 512 × 512 px). Das aktuelle Symbol ist ein Platzhalter.
- Logos, Originalnamen, Beschreibungen und Regeln der 46 Gruppen. Einige Namen sind vorläufig, z. B. „Kreati Vität“ und „Ausflug-Urlaubtipps“.
- Welche Gruppen sollen **Freigabe** zum Beitritt verlangen? Kandidaten wären z. B. „Psychische Begleitung“, „Dienst & Gesundheit – Austausch für Soldaten“ und „Angehörige“. Derzeit sind alle offen.
- Welche Gruppen sollen zentrale Ankündigungen **nur bei ausdrücklicher Auswahl** erhalten?
- Gruppen-Admins und Moderation je Gruppe (Personen, die schon in WhatsApp admin sind).
- Ist „NextGen Warriors“ auch für Minderjährige gedacht?
- Zukunft der Gruppe „Vereinsmitglieder Spezial“ (derzeit archiviert).
- Endgültige Community-Regeln und ein Begrüßungstext für neue Mitglieder.

## C. Risiken
| Risiko | Einschätzung | Gegenmaßnahme |
|---|---|---|
| Gesundheitsdaten in Gruppenchats | hoch (Art. 9 DSGVO) | DSFA, klare Hinweise, Datensparsamkeit, Zugriff nur für Mitglieder, rechtliche Prüfung |
| Neue Spam-Muster, die die Regeln nicht erkennen | mittel | Meldefunktion, Duplikaterkennung, persönliche Freischaltung, Regeln laufend pflegen |
| Ausfall oder Kompromittierung des Gründer-Accounts | mittel | 2FA, zweiter Community-Admin, Wartezeit bei Übertragung, Notfallprozess |
| Abhängigkeit von einem Anbieter | gering bis mittel | quelloffener Standard (PostgreSQL), Selbstbetrieb möglich, eigene Backups |
| Echtzeit und E-Mail noch nicht am echten System getestet | mittel | erster Schritt nach Einrichtung des Projekts |
| Überlastung des Moderationsteams | mittel | klare Zuständigkeit je Gruppe, Dringlichkeitsstufen, Pacing auch für das Team |

## D. Nicht umgesetzt (bewusst und ehrlich gekennzeichnet)
Bilder, Sprachnachrichten, Dokumente, Videos und Umfragen in Chats · Wissensbibliothek · Teilen von Beiträgen ·
Erwähnungen mit Benachrichtigung · Push-Benachrichtigungen · private Nachrichten und Ende-zu-Ende-Verschlüsselung ·
Buddy-Suche · Veranstaltungen · Selbsthilfegruppen-Finder · Online-Status und Lesebestätigungen (Einstellungen werden
schon gespeichert) · Bearbeitungsmaske für Prüfregeln · semantische Suche · KI-Assistent · Virenscan.
