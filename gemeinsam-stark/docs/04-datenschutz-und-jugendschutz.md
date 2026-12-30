# 4. Datenschutz und Jugendschutz

> **Wichtig:** Diese Anwendung ist durch ihre technischen Funktionen allein **nicht** „DSGVO-konform“.
> Ob sie es ist, hängt auch von Betreiberstruktur, Verträgen, Rechtsgrundlagen, Prozessen und Texten ab.
> Eine rechtliche Prüfung durch eine fachkundige Person ist vor dem Start notwendig.

## 4.1 Was technisch umgesetzt ist (Privacy by Design)
- **Datenschutzfreundliche Voreinstellungen:** Alle Sichtbarkeitsschalter sind aus. Kein Online-Status, keine Lesebestätigungen, keine Inhalte auf dem Sperrbildschirm.
- **Datenminimierung:** keine Pflicht für Telefonnummer, Klarname, Geburtsdatum, Adresse oder Diagnose. Suchanfragen werden nicht gespeichert, keine Analyse-Dienste, keine Werbung.
- **Zugriff nach Rolle,** serverseitig geprüft. Die Verwaltung hat keinen Zugang zu privaten Nachrichten (diese gibt es noch nicht).
- **Betroffenenrechte:** Datenauskunft als JSON-Download im Profil und Kontolöschung (Edge Function, entfernt eigene Nachrichtentexte). Die Einwilligung zu den Regeln ist versioniert, bei Änderungen wird erneut bestätigt.
- **Speicherort:** Supabase-Region EU (Frankfurt), sofern so angelegt.
- **Gerät:** Der Service Worker speichert nur die App-Hülle, keine Nachrichten.
- **Spracheingabe:** freiwillig und standardmäßig aus, mit Hinweis, dass der Browser die Aufnahme je nach Hersteller überträgt. Die Texteingabe bleibt immer möglich.
- **Vorlesen:** nutzt die Sprachausgabe des Geräts.
- **Energiesparmodus:** wird nicht ausgewertet und nicht zur Überwachung genutzt (nur eine Einstellung).

## 4.2 Was vor dem Start organisatorisch nötig ist
1. **Verantwortliche Stelle festlegen** (Privatperson, Verein, gGmbH …). Nötig für Impressum und Datenschutzerklärung.
2. **Datenschutz-Folgenabschätzung (Art. 35 DSGVO)** prüfen. Bei einer Community, in der Gesundheitsdaten (Art. 9) in größerem Umfang ausgetauscht werden, ist sie **sehr wahrscheinlich erforderlich**.
3. **Rechtsgrundlage:** für Gesundheitsangaben ausdrückliche Einwilligung (Art. 9 Abs. 2 lit. a) bzw. die Grundlage für Vereine (lit. d) prüfen.
4. **Auftragsverarbeitungsverträge** mit Supabase und dem E-Mail-Dienst; den US-Bezug bewerten (EU-US Data Privacy Framework).
5. **Verzeichnis von Verarbeitungstätigkeiten**, Löschkonzept (z. B. Fristen für abgelehnte Anträge, Sicherheitsereignisse, Protokolle), Prozess bei Datenpannen (72-Stunden-Meldung).
6. **Rechtstexte prüfen lassen.** Alle Texte in der App sind als „Entwurf“ gekennzeichnet.

**Löschfristen** (vom Gründer am 30.12.2026 festgelegt, umgesetzt in `private.ops_aufraeumen()`, täglich 03:41 per `pg_cron`):
abgelehnte Anträge 6 Monate, Sicherheitsereignisse 12 Monate, abgeschlossene Moderationsfälle 24 Monate,
Anmeldeprotokolle mit IP-Adressen (`auth.audit_log_entries`, IP in `auth.sessions`) 7 Tage. Die Protokolle der
Docker-Dienste werden sonntags geleert (höchstens 7 Tage alt). Caddy schreibt keine Zugriffsprotokolle.
**Offen:** Frist für das Administrationsprotokoll (Vorschlag 36 Monate).

**Einwilligung:** Der Aufnahmeantrag verlangt die ausdrückliche Einwilligung zu freiwilligen Gesundheitsangaben
(Art. 9 Abs. 2 lit. a DSGVO) und die Bestätigung „mindestens 18 Jahre“. Beides wird versioniert in `consents` gespeichert.

## 4.3 Verschlüsselung – transparente Abgrenzung

| Bereich | Schutz | Server kann lesen? | Warum |
|---|---|---|---|
| Gruppenchats, Ankündigungen | TLS bei der Übertragung, Verschlüsselung der Datenträger beim Hoster | ja | Suche, Moderation, Meldungen und Wissensbibliothek brauchen Zugriff |
| Wissensbibliothek (Phase 2) | wie oben | ja | bewusst durchsuchbar |
| Private Nachrichten (Phase 3) | **Ziel:** Ende-zu-Ende-Verschlüsselung | Ziel: nein | Noch nicht umgesetzt, daher wird nichts versprochen. Gemeldete Inhalte werden dann von der meldenden Person freiwillig mitgeschickt |

## 4.4 Jugendschutz
Die Gruppe „Austausch U18“ ist **geschlossen**. Technisch erzwungen:
- Eine Jugendschutz-Gruppe lässt sich nicht aktivieren, solange `youth_protection_concept_approved` nicht gesetzt ist (Datenbank-Trigger, getestet: TEST 21). Setzen darf das nur der Gründer.
- Jugendschutz-Gruppen sind immer „nur auf Einladung“, nicht durchsuchbar und erhalten Ankündigungen nur bei ausdrücklicher Auswahl.
- Nie automatischer Beitritt.

**Vor einer Aktivierung zu erarbeiten** (eigenes Konzept, möglichst mit einer Fachstelle für Jugendschutz):
altersgerechtes Aufnahmeverfahren, ggf. Einwilligung der Sorgeberechtigten (Art. 8 DSGVO: unter 16 Jahren),
geschulte Moderation, **keine privaten Kontakte zwischen Erwachsenen und Minderjährigen** (bei den privaten Nachrichten
in Phase 3 technisch zu sperren), keine Standortangaben, einfache Meldewege, Eskalations- und Kinderschutzverfahren,
Prüfung der Pflichten nach dem Jugendschutzgesetz und dem Digital Services Act.

„NextGen Warriors – für junge Betroffene“ ist derzeit eine normale Gruppe. **Offene Frage:** Richtet sie sich auch an
Minderjährige? Dann gilt dasselbe wie für U18.
