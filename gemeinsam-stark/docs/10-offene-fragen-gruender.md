# 10. Offene Fragen, benötigte Angaben und Risiken

## A. Entscheidungen des Gründers (Datenschutz, Sicherheit, Kosten, Betrieb)
1. ✅ **Hosting:** eigener Server bei einem deutschen Hoster (Entscheidung vom 19.12.2026, Kapitel 11).
2. **Wer betreut den Server?** Eine feste, technisch versierte Person und eine Vertretung, mit SSH-Zugang.
   Ohne diese Personen sollte die App nicht mit echten Mitgliedern starten.
3. **Welcher Hoster?** Rechenzentrum in Deutschland, AVV, Mail-Paket. Ich kann Angebote anhand der Kriterien in 11.1 vergleichen.
4. **Betreiberstruktur:** Wer ist rechtlich verantwortlich (Privatperson, Verein, gemeinnützige Gesellschaft)? Ohne diese Festlegung gibt es weder Impressum noch Datenschutzerklärung und keinen Start.
5. ✅ **E-Mail-Dienst:** Postfach beim Hoster (SMTP), kein zusätzlicher Anbieter nötig.
6. ✅ **CAPTCHA:** vorerst keines (E-Mail-Bestätigung, persönliche Freischaltung, Erkennungsregeln). Bei Problemen ist eine Nachrüstung möglich.
7. **Registrierungsmodus zum Start:** „offen mit Freischaltung“ oder „nur mit Einladungslink“? Empfehlung für den Umzug: nur mit Einladung.
8. **Löschfristen** (Vorschlag in Kapitel 4).
9. **Domain**, z. B. `gemeinsam-stark.de`: Verfügbarkeit prüfen, Markenrechte beachten.
10. **Wer verwahrt den geheimen Sicherungsschlüssel?** Zwei Kopien offline, z. B. Gründer und Vertretung.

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
| Abhängigkeit von einem Anbieter | gering | Selbstbetrieb mit quelloffener Software; Umzug zu einem anderen Hoster per Sicherung und Wiederherstellung (getestet) |
| Server wird nicht gepflegt (Updates, Sicherungen) | **hoch** bei Eigenbetrieb | benannte betreuende Person mit Vertretung, automatische Sicherheitsupdates, `zustand.sh`, Wartungsplan (Kapitel 11.7) |
| Echter Server, echtes Postfach und Firewall-Skript noch nicht in Echtbetrieb geprüft | mittel | gemeinsamer Ende-zu-Ende-Test bei der Einrichtung (Kapitel 11.10) |
| Überlastung des Moderationsteams | mittel | klare Zuständigkeit je Gruppe, Dringlichkeitsstufen, Pacing auch für das Team |

## D. Nicht umgesetzt (bewusst und ehrlich gekennzeichnet)
Bilder, Sprachnachrichten, Dokumente, Videos und Umfragen in Chats · Wissensbibliothek · Teilen von Beiträgen ·
Erwähnungen mit Benachrichtigung · Push-Benachrichtigungen · private Nachrichten und Ende-zu-Ende-Verschlüsselung ·
Buddy-Suche · Veranstaltungen · Selbsthilfegruppen-Finder · Online-Status und Lesebestätigungen (Einstellungen werden
schon gespeichert) · Bearbeitungsmaske für Prüfregeln · semantische Suche · KI-Assistent · Virenscan.
