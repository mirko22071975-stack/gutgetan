# 3. Sicherheits- und Berechtigungskonzept

Orientierung: OWASP Top 10 und OWASP ASVS. **Absolute Sicherheit vor Bots gibt es nicht.** Das System senkt das
Risiko über mehrere voneinander unabhängige Schutzebenen.

## 3.1 Grundprinzip: Der Server entscheidet

1. **Row-Level Security** auf allen Tabellen (`force row level security`). Ohne passende Richtlinie gibt es keinen Zugriff.
2. **Keine direkten Schreibrechte** auf sensible Tabellen. Rollen, Status, Mitgliedschaften, Nachrichten und Sperren
   ändern sich nur über geprüfte SQL-Funktionen (`security definer`, fester `search_path`).
3. **Spaltenrechte:** Mitglieder dürfen an ihrem Profil nur unkritische Felder ändern. `status`, `community_role` usw.
   sind auf Datenbankebene gesperrt (getestet: TEST 16).
4. **Interne Prüffunktionen** liegen im Schema `private`, das die Supabase-API nicht veröffentlicht. So lässt sich nicht
   abfragen, wer Mitglied welcher (z. B. psychologischen) Gruppe ist.
5. Die Oberfläche blendet Funktionen nur aus Bequemlichkeit aus. Die eigentliche Sicherheit liegt im Server.

## 3.2 Rollen und Rechte

| Rolle | Rechte |
|---|---|
| **Gründer** (genau einer, per eindeutigem Index erzwungen) | alle Rechte; als Einziger: Rollen vergeben, Rechte vergeben, 2FA-Pflicht und Jugendschutz-Freigabe ändern, Gründerrolle übertragen. **Kein** Zugang zu privaten Nachrichten |
| **Community-Admin** | nur die einzeln vom Gründer vergebenen Rechte (12 Rechte, siehe `src/lib/types.ts`) |
| **Moderation** (communityweit) | Meldungen und Fälle sehen und bearbeiten (`reports.handle`), weitere Rechte nur bei ausdrücklicher Vergabe |
| **Gruppen-Admin** | nur in zugewiesenen Gruppen: Texte und Regeln, Beitrittsanfragen, Moderation ernennen, anheften, freigeben, entfernen, verwarnen und stummschalten in der Gruppe, aus der Gruppe entfernen |
| **Gruppen-Moderation** | in der Gruppe: Beiträge prüfen, freigeben, entfernen |
| **Mitglied** | Gruppen beitreten, schreiben, reagieren, merken, melden, suchen |
| **Neues Mitglied** | wie Mitglied, aber für einstellbar viele Tage (Standard 14): Links werden vor Veröffentlichung geprüft, strengere Frequenzgrenze |

**Gründerschutz:** Den Gründer kann niemand sperren, herabstufen oder aus Gruppen entfernen.
Ein Wechsel ist nur über `initiate_founder_transfer` möglich. Ziel muss ein Community-Admin sein. Danach läuft eine
Wartezeit (Standard 72 Stunden), in der beide abbrechen können. Erst dann bestätigt die Empfängerperson mit 2FA.
Ist der Gründer-Zugang verloren, gibt es eine Notfall-Wiederherstellung (`private.ops_recover_founder`). Sie ist
nur im SQL-Editor des Datenbankbetreibers ausführbar, verlangt eine Begründung, wird als kritisches
Sicherheitsereignis protokolliert und sollte nach dem Vier-Augen-Prinzip erfolgen (Kapitel 5).

**Zwei-Faktor-Pflicht:** Alle Verwaltungsfunktionen verlangen eine Sitzung mit `aal2`, also eine bestätigte
Authenticator-App. Der Server prüft das im JWT-Claim (getestet). Die Pflicht ist standardmäßig an.

## 3.3 Bot-, Spam- und Betrugsschutz (5 Stufen)

**Stufe 1 – Registrierung**
- E-Mail-Bestätigung ist Pflicht, bevor ein Antrag möglich ist (Supabase Auth plus Serverprüfung, getestet).
- Supabase Auth begrenzt Anmelde- und Registrierungsversuche (Rate Limits, einstellbar im Dashboard).
- Registrierungswellen: Über dem Grenzwert (Standard 20 je 10 Minuten) werden neue Konten als „auffällig“ markiert und es entsteht ein Sicherheitsereignis.
- Wegwerf-Adressen aus einer erweiterbaren Liste werden markiert.
- Honeypot-Feld im Aufnahmeformular; identische Antragstexte verschiedener Konten werden erkannt.
- Höchstens 3 Anträge pro Tag und Konto, nur ein offener Antrag.
- Einladungslinks: zufällig (192 Bit), nur als SHA-256-Hash gespeichert, befristet, Nutzungszahl begrenzt, widerrufbar. Optional ist ein Modus „nur mit Einladung“ möglich.
- **Die Freischaltung erfolgt immer persönlich durch einen Menschen.** Die automatische Prüfung liefert nur Hinweise.
- CAPTCHA: Supabase unterstützt hCaptcha und Cloudflare Turnstile. Beides ist noch **nicht** eingebunden, weil es Daten an US-Dienste überträgt. Entscheidung des Gründers (Kapitel 10).

**Stufe 2 – Innerhalb der Community**
- Frequenzgrenzen: 8 Nachrichten pro Minute und 80 pro Stunde; neue oder auffällige Konten 3 pro Minute.
- Gleicher Text in mindestens 3 Gruppen innerhalb von 24 Stunden gilt als Massennachricht: Der Beitrag wird zurückgehalten, es entsteht ein Spamfall mit hoher Dringlichkeit.
- Gleicher Text von mehreren Konten innerhalb einer Stunde (Bot-Netz): Der Beitrag wird zurückgehalten.
- Bei offenem Spamverdacht werden weitere Beiträge vorläufig geprüft. **Es gibt keine automatische Sperre.**
- Schutz vor dem Sammeln von Mitgliederdaten: Profile sind nur bei gemeinsamer aktiver Gruppe sichtbar, E-Mails nie.
- Private Massennachrichten: entfällt, solange es keine privaten Nachrichten gibt (Phase 3: Kontaktanfrage mit Zustimmung und Mengenbegrenzung).

**Stufe 3 – Automatische Inhaltsprüfung** (`moderation_rules`, 13 Startregeln)
- Kategorien: Aktienwerbung, Renditeversprechen, Krypto, Kontaktaufnahme außerhalb (z. B. „schreib mir per WhatsApp“, wa.me, t.me), Schneeballsysteme, Phishing, Kurzlinks, Produktwerbung, Vorkasse, Heilversprechen, Beleidigung, Bedrohung, Telefonnummern oder IBAN.
- Ab 30 Punkten wird der Beitrag veröffentlicht und zusätzlich von Menschen gesichtet. Ab 60 Punkten wird er zurückgehalten, bis ihn jemand freigibt.
- **Kontextbezug:** Einzelbegriffe wie „Krypto“ führen allein nur zur Sichtung. Medikamente, Therapien und Nahrungsergänzung lösen bewusst keine Regel aus (getestet mit Beispielsätzen zu Vitamin D, LDN, Magnesium und Reha).
- Fehlentscheidungen lassen sich mit einem Klick korrigieren („Freigeben“ bzw. „Fehlalarm“).
- Grenzen: Eine regelbasierte Prüfung erkennt neue Formulierungen nicht zuverlässig. Deshalb gibt es zusätzlich Meldungen und die Duplikaterkennung. Phase 4 ergänzt eine lernende Erkennung.

**Stufe 4 – Sicherheitszentrale:** Moderationsfälle, zurückgehaltene Beiträge, Maßnahmen und Sperren (aufhebbar),
Sicherheitswarnungen, Prüfregeln, Moderationsverlauf und aggregierte Kennzahlen. Mitglieder können eine Überprüfung
beantragen, auch im gesperrten Zustand.

**Stufe 5 – Technische Sicherheit**

| Anforderung | Umsetzung |
|---|---|
| 2FA für Verwaltung | TOTP über Supabase Auth, serverseitig erzwungen |
| Passwortspeicherung | bcrypt (Supabase Auth), mindestens 10 Zeichen; im Dashboard „Leaked Password Protection“ aktivieren |
| Verschlüsselte Übertragung | ausschließlich HTTPS/WSS (Supabase, Hosting) |
| Sitzungen | kurzlebige JWT mit Refresh-Token und PKCE-Flow. Gesperrte Konten verlieren den Zugriff sofort, weil jede Anfrage den Status prüft |
| Brute-Force | Rate Limits von Supabase Auth |
| SQL-Injection | nur parametrisierte Abfragen (PostgREST), keine dynamischen SQL-Strings mit Eingaben |
| XSS | React maskiert alle Ausgaben, kein `dangerouslySetInnerHTML`; Nachrichten werden als Text dargestellt |
| CSRF | Anmeldung per Bearer-Token statt Cookies, daher nicht relevant |
| Dateizugriff | private Buckets, RLS auf `storage.objects`, nur kurzlebige signierte URLs (getestet: TEST 13 auf Richtlinienebene) |
| Uploads | Logos: nur PNG, JPG oder WebP, höchstens 1 MB (Bucket-Regel). Phase 2: Virenscan vor Freigabe |
| SSRF | Es gibt noch keine Linkvorschau. In Phase 2 nur serverseitig mit Sperre privater IP-Bereiche |
| Protokolle | Sicherheitsereignisse ohne Nachrichtentexte (getestet). Der Service Worker speichert keine Inhalte |
| Geheimnisse | keine Schlüssel im Code; `.env` ist von Git ausgeschlossen; die Service-Rolle nur in Edge Functions |
| Backups | Supabase-Tagessicherung (Pro), zusätzlich verschlüsselte eigene Sicherungen (Kapitel 5) |
| Updates | `npm audit` und Dependabot empfohlen; Supabase pflegt die Server |

## 3.4 Bekannte Grenzen und Risiken
- Die Echtzeit-Übertragung wurde lokal nicht gegen ein echtes Supabase-Realtime getestet. Supabase prüft RLS für `postgres_changes`, das muss am echten Projekt verifiziert werden.
- Der unabhängige Penetrationstest steht vor dem Produktivstart noch aus.
- Ende-zu-Ende-Verschlüsselung gibt es **nicht**. Gruppenchats sind auf dem Server lesbar, nur mit Transportverschlüsselung. Das ist nötig, damit Suche und Moderation funktionieren. Private Nachrichten folgen erst nach Prüfung einer E2E-Lösung.
