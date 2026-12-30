# 11. Betrieb auf einem eigenen Server in Deutschland

**Entscheidung des Gründers (19.12.2026):** Gemeinsam Stark läuft auf einem eigenen, gemieteten Server bei einem
deutschen Hoster (Variante B). Alle Daten liegen dann bei einem einzigen Vertragspartner in Deutschland.

Die App selbst bleibt unverändert. Auf dem Server läuft die quelloffene Supabase-Software in Docker, also dieselbe Technik
wie in der Cloud-Variante, nur unter eigener Verantwortung. Die Einrichtung ist in Skripten festgehalten
(`betrieb/`) und wurde in einer Testumgebung vollständig durchgespielt (siehe Abschnitt 11.10).

> **Wichtig:** Ein eigener Server ist günstiger und datenschutzfreundlicher, aber **nicht wartungsfrei**.
> Es braucht eine feste, technisch versierte Person (mit Vertretung), die den Server betreut:
> ca. 1 Stunde pro Woche für Prüfungen und Updates, zusätzlich gelegentlich mehr.
> Ohne diese Person ist ein Server mit Gesundheitsdaten ein Sicherheitsrisiko.

## 11.1 Was gebraucht wird

| | Mindestens | Empfohlen | Bemerkung |
|---|---|---|---|
| Server (VPS) | Test/Pilot: 2 vCPU, 2 GB RAM + 4 GB Swap · Echtbetrieb: 4 GB RAM | 4 vCPU, 8 GB RAM, 80 GB SSD | Gemessen im Ruhezustand: ca. 625 MB RAM (Studio aus, Standard) bzw. 1,1 GB (Studio an). Swap richtet `server-vorbereiten.sh` bei kleinen Servern selbst ein. Rechenzentrum in Deutschland |
| Betriebssystem | Ubuntu 24.04 LTS | – | nur damit getestet |
| Domain | z. B. `gemeinsam-stark.de` | – | Verfügbarkeit und Markenrechte prüfen |
| E-Mail-Postfach mit SMTP | z. B. `noreply@…` beim selben Hoster | – | für Bestätigungs- und Passwort-Mails |
| SSH-Schlüssel | für jede betreuende Person | – | statt Passwort |
| Auftragsverarbeitungsvertrag (AVV) | mit dem Hoster abschließen | – | bieten seriöse Hoster im Kundenmenü an |

**Hoster auswählen:** Rechenzentrum in Deutschland, AVV nach Art. 28 DSGVO, möglichst ISO-27001-zertifiziertes Rechenzentrum,
Snapshots oder Backup-Speicher buchbar, Mail-Paket mit SMTP. Die Serverpreise sind 2026 bei mehreren Anbietern stark
gestiegen. Deshalb vor der Bestellung die aktuellen Preise vergleichen (Kapitel 7).

## 11.1a Hinweise für netcup (gewählter Hoster, Dezember 2026)

Der Gründer hat einen Server bei netcup gemietet. Die folgenden Punkte gelten **zusätzlich** zu 11.2. Die Angaben stammen
aus der netcup-Hilfe ([Firewall](https://www.netcup.com/en/helpcenter/documentation/server/firewall),
[Blogbeitrag zur Firewall](https://www.netcup.com/en/blog/webhosting/new-netcup-firewall),
[SSH-Schlüssel in der SCP](https://community.netcup.com/en/tutorials/sshkey-setup-image-scp/),
[AVV](https://www.netcup.com/en/helpcenter/documentation/general/dpa)). Die Menüs können sich ändern. Im Zweifel gilt die
aktuelle netcup-Hilfe.

| Schritt | Wo | Was |
|---|---|---|
| 1. Standort prüfen | Bestellung / SCP | Rechenzentrum muss in **Deutschland** liegen (Nürnberg), nicht Wien oder USA |
| 2. AVV abschließen | Kundenportal (CCP) | Auftragsverarbeitungsvertrag nach Art. 28 DSGVO abschließen und als PDF ablegen. Wo genau im CCP: siehe netcup-Hilfe „DPA“ |
| 3. SSH-Schlüssel anlegen | eigener Rechner | Windows 10/11: PowerShell öffnen, `ssh-keygen -t ed25519` eingeben und alle Fragen mit Enter bestätigen (ein Passwort für den Schlüssel ist empfohlen). Der Inhalt von `C:\Users\NAME\.ssh\id_ed25519.pub` ist der **öffentliche** Schlüssel |
| 4. Schlüssel hinterlegen | Server Control Panel (SCP) | Öffentlichen Schlüssel in der SCP speichern (Tutorial siehe oben). Die Datei **ohne** `.pub` bleibt geheim auf dem eigenen Rechner |
| 5. Ubuntu installieren | SCP → Medien → Images | netcup liefert Server oft mit Debian aus. Deshalb **Ubuntu 24.04 LTS** neu installieren, die ganze Festplatte verwenden und dabei den SSH-Schlüssel auswählen |
| 6. Firewall freigeben | SCP → Firewall | Die netcup-Firewall ist bei neuen Servern eingeschaltet. Eingehend erlauben: **TCP 22** (SSH), **TCP 80**, **TCP 443**, optional **UDP 443**. Zusätzlich richtet `server-vorbereiten.sh` die Server-Firewall (ufw) ein. Beide Ebenen sind gewollt |
| 7. Erste Anmeldung | PowerShell | `ssh root@IP-ADRESSE`. Die IP-Adresse steht in der SCP |
| 8. Snapshot | SCP → Snapshots | Vor `server-vorbereiten.sh` und vor jedem größeren Update einen Snapshot anlegen. Ein Snapshot **ersetzt keine Sicherung**, er liegt beim selben Anbieter |
| 9a. Tarif | – | Gemietet ist ein **VPS nano G11s**, nach Benchmarks und Angebotsbeiträgen vermutlich 2 vCore und 2 GB RAM. Das reicht für Test und Pilotgruppe (gemessen 625 MB im Ruhezustand), für den Umzug aller 46 Gruppen ist ein größerer Tarif ratsam |
| 9. E-Mail | SCP → Firewall | Die netcup-Standardregel **„netcup Mail block“** sperrt ausgehend die Ports **25, 465 und 587**, also jeden Mailversand. Gesehen am 23.12.2026. Für die Bestätigungs-Mails eine eigene Regel **oberhalb** davon anlegen: ausgehend TCP 587 erlauben, möglichst nur zum Mailserver des eigenen Postfachs. Die Sperre für 25 und 465 bleibt bestehen. Eingehend lässt die netcup-Firewall standardmäßig alles durch („Accept all“); die eigentliche Eingangssperre übernimmt ufw auf dem Server **Erledigt 23.12.2026:** SCP → „Firewall Policys“ → eigene Policy „Mailversand 587 erlauben“ (eine Regel: AUSGEHEND, TCP, ACCEPT, Dst-Port 587) angelegt, dann am Server → Firewall → „Firewall Policys editieren“ zugewiesen. Die netcup-Default-Policys erscheinen dort nicht zur Auswahl, bleiben aber wirksam. Test auf dem Server mit `timeout 8 bash -c '</dev/tcp/mx984f.netcup.net/587'`: 587 offen, 25 weiter gesperrt. **Nachtrag 28.12.2026 – wichtig:** Sobald eine eigene Policy zugewiesen ist, steht unter „Implizite Regeln“ **„Drop all – AUSGEHEND“**: Ausgehend wird dann alles verworfen, was nicht ausdrücklich erlaubt ist (Folge: kein GitHub, keine Ubuntu-Updates, keine Docker-Images; Ping und DNS gingen trotzdem, was die Fehlersuche erschwert). Lösung: zusätzliche Policys „ausgehend“ (AUSGEHEND, TCP, ACCEPT, alles beliebig) und „allow outing udp“ (dasselbe mit UDP) zuweisen, danach auf der Firewall-Seite des Servers unten **„Speichern“** klicken. Test: `curl -4 -m 10 -I https://github.com` → HTTP/2 200. Port 587 war danach wieder gesperrt, weil „netcup Mail block“ (Regel „drop outgoing submission“) vor den eigenen Policys ausgewertet wird – **Lösung (30.12.2026):** Der netcup-Support sperrt selbst nichts; „netcup Mail block“ ist eine eigene, löschbare Policy. Server → Firewall → bei „netcup Mail block“ „Löschen“ → „Speichern“. Danach 587 OFFEN. Port 25 auf dem Server wieder sperren: `ufw deny out 25/tcp`. Prüfen nach jeder Firewall-Änderung: ausgehend 443 **und** 587. |

> **Stand 23.12.2026:** `server-vorbereiten.sh` ist auf dem echten netcup-Server (VPS nano G11s, 1,9 GB RAM, 58 GB,
> Ubuntu 24.04.5 BIOS Minimal) **erfolgreich gelaufen**. Geprüft wurden danach:
> - Anmeldung nur mit Schlüssel, auch nach dem Neustart
> - 4 GB Swap aktiv
> - ufw aktiv mit 22, 80, 443/tcp und 443/udp
> - Docker 29.10.2
>
> `installieren.sh` ist auf diesem Server noch nicht gelaufen, dafür fehlen noch Domain und Mail-Postfach.
>
> Erfahrungen aus der Einrichtung:
> - In der SCP gab es kein Feld für den SSH-Schlüssel. Der Schlüssel wurde nach der ersten Anmeldung mit dem per Mail
>   zugesandten Root-Passwort hinterlegt.
> - Beim Image auf die Versionsnummer achten: 24.04.5, nicht 22.04.5.
> - Hinweise auf „do-release-upgrade“ (26.04) ignorieren.

> **Stand 30.12.2026 – Installation abgeschlossen:** `installieren.sh` lief durch, alle Dienste „healthy“, `https://gemeinsam-stark-netzwerk.de` antwortet (200), Test-Mail über mx984f.netcup.net:587 erfolgreich, erste Sicherung (`.age`) von Hand erstellt, Gründerkonto per `ops_bootstrap_founder` eingerichtet. Offen: Zwei-Faktor-Anmeldung, Wiederherstellung üben, Impressum/Datenschutz fertigstellen (vor Einladung weiterer Mitglieder).
> **Stand 30.12.2026, abends:** Zwei-Faktor-Anmeldung für das Gründerkonto aktiv. Impressum, Datenschutzerklärung, Nutzungsbedingungen, Community-Regeln und Kontakt eingetragen (Entwürfe, rechtliche Prüfung steht aus). Einwilligung (Art. 9) und Mindestalter im Aufnahmeantrag, Löschfristen laufen täglich. AV-Vertrag mit netcup abgeschlossen. Offen: rechtliche Prüfung, Datenschutz-Folgenabschätzung, Vertretung als Admin, Wiederherstellung üben.
> Hinweise: Postfach-Passwort nur aus Buchstaben/Ziffern/Bindestrich (Sonderzeichen stören in den .env-Dateien). Lange Befehle in `tmux` starten.

## 11.2 Erstmalige Einrichtung – Schritt für Schritt

1. **Server bestellen** (Ubuntu 24.04) und dabei den **öffentlichen SSH-Schlüssel** hinterlegen.
2. **DNS:** Beim Domain-Anbieter einen A-Eintrag (und ggf. AAAA) von `gemeinsam-stark.de` auf die IP-Adresse des Servers setzen.
3. **E-Mail-Postfach** `noreply@gemeinsam-stark.de` anlegen; SMTP-Server, Port und Passwort notieren.
   Beim Domain-Anbieter SPF/DKIM für die Domain aktivieren, sonst landen Mails im Spam.
4. **Code auf den Server bringen.** Das Repository ist derzeit **öffentlich** (Stand 22.12.2026). Das ist vertretbar, weil
   im Code keine geheimen Schlüssel stehen. Auf dem Server reicht dann:
   `git clone --depth 1 -b claude/gifted-volta-omze5s https://github.com/mirko22071975-stack/gutgetan.git /root/gutgetan`
   und danach `cd /root/gutgetan/gemeinsam-stark`. Wird das Repository später privat gestellt: vom eigenen Rechner mit
   `scp -r gemeinsam-stark root@SERVER:/root/` kopieren oder einen nur lesenden Deploy-Schlüssel verwenden.
5. **Server absichern:**
   ```
   ssh root@SERVER
   cd /root/gemeinsam-stark/betrieb
   sh server-vorbereiten.sh
   ```
   Eine zweite SSH-Sitzung offen lassen, bis geprüft ist, dass die Anmeldung weiterhin funktioniert.
6. **Sicherungsschlüssel erzeugen – auf dem eigenen Rechner, NICHT auf dem Server:**
   `age-keygen -o gemeinsam-stark-sicherung.key` (Programm „age“, für Windows/macOS/Linux erhältlich).
   **Wichtig ab age 1.4:** `age-keygen` erzeugt dort standardmäßig einen quantensicheren Schlüssel (`age1pq1…`, sehr lang),
   den die age-Version aus Ubuntu 24.04 nicht kennt. Deshalb mit `age-keygen -pq=false -o …` einen klassischen Schlüssel
   (`age1…`, ca. 62 Zeichen) erzeugen. Windows: `winget install FiloSottile.age`, danach neue PowerShell öffnen.
   Die Datei ist der **geheime Schlüssel**: zweimal offline aufbewahren (z. B. USB-Stick im Tresor und Ausdruck).
   Ohne ihn sind die Sicherungen wertlos. Die Zeile `Public key: age1…` ist der öffentliche Schlüssel für den Server.
7. **Einstellungen ausfüllen:**
   ```
   cp einstellungen.env.beispiel einstellungen.env
   nano einstellungen.env       # DOMAIN, SMTP-Daten, SICHERUNG_SCHLUESSEL=age1…
   chmod 600 einstellungen.env
   ```
8. **Installieren:** `sh installieren.sh`. Das dauert beim ersten Mal ca. 5–15 Minuten. Das Skript erledigt:
   - lädt die fest geprüfte Supabase-Version (`self-hosted/v0.8.6`)
   - erzeugt **alle geheimen Schlüssel auf dem Server selbst**, sie stehen nie im Code
   - baut die App, startet alles, spielt die Datenbank und die 46 Gruppen ein
   - richtet die Zeitsteuerung für Ankündigungen und die tägliche Datensicherung (03:17 Uhr) ein
   - das HTTPS-Zertifikat holt sich der Webserver automatisch bei Let's Encrypt
9. **Gründerkonto einrichten:**
   1. In der App unter `https://gemeinsam-stark.de` registrieren und die E-Mail bestätigen.
   2. Auf dem Server:
      ```
      docker exec -it supabase-db psql -U postgres -c "select private.ops_bootstrap_founder('DEINE-ADRESSE@…');"
      ```
   3. In der App unter *Profil → Sicherheit* die **Zwei-Faktor-Anmeldung** einrichten. Ohne sie ist die Verwaltung gesperrt.
10. **Prüfen:** `sh zustand.sh` muss „Alles in Ordnung.“ melden (die Sicherung erscheint erst nach der ersten Nacht).
    Zusätzlich einmal `sh sicherung.sh` von Hand ausführen und die Wiederherstellung üben (11.5).

## 11.3 Was von außen erreichbar ist

Nach außen sind **nur Port 80 und 443** (Webserver Caddy) sowie SSH (22) offen.

- **Erreichbar:** die App und genau die Schnittstellen, die sie braucht: Anmeldung, Daten über Datenbankregeln, Echtzeit,
  Dateien und die Funktion zur Kontolöschung.
- **Gesperrt** (geprüft im Test):
  - Verwaltungs-Endpunkte der Anmeldung
  - Selbstbeschreibung der Schnittstelle
  - GraphQL
  - Datenbank-Verwaltung (`/pg`)
  - Bucket-Verwaltung
  - Echtzeit-Verwaltung
- **Datenbank und Verbindungs-Pooler:** nicht von außen erreichbar; der Pooler ist abgeschaltet.
- **Verwaltungsoberfläche (Supabase Studio):** standardmäßig **abgeschaltet** (spart Arbeitsspeicher). Bei Bedarf `GS_STUDIO=an` in `einstellungen.env` setzen und `sh installieren.sh` erneut ausführen. Erreichbar ist sie dann nur über einen SSH-Tunnel:
  `ssh -L 3000:127.0.0.1:3000 root@SERVER`, dann im Browser `http://localhost:3000`.
  Wer SSH-Zugang hat, hat damit vollen Datenbankzugriff. SSH-Zugang deshalb nur an benannte Personen vergeben.

Gesetzt werden die Sicherheits-Kopfzeilen Content-Security-Policy, HSTS, `nosniff` und `no-referrer`.

## 11.4 Datensicherung

- **Automatisch:** täglich um 03:17 Uhr mit `betrieb/sicherung.sh`.
  - **Gesichert werden:** alle Datenbank-Inhalte (Konten, Zwei-Faktor-Einstellungen, Gruppen, Nachrichten, Ankündigungen,
    Moderation, Protokolle), hochgeladene Dateien und die Server-Einstellungen.
  - **Verschlüsselung:** mit dem öffentlichen age-Schlüssel. Der Server selbst kann seine Sicherungen **nicht** entschlüsseln.
  - **Aufbewahrung:** 14 Tage auf dem Server (`SICHERUNG_TAGE`).
- **Zweiter Ort (dringend empfohlen):** z. B. ein Speicherplatz bei einem anderen Anbieter oder in einem anderen Rechenzentrum.
  `SICHERUNG_EXTERN=benutzer@speicher:/pfad` in `einstellungen.env` eintragen und einen SSH-Schlüssel dafür einrichten.
  Eine Sicherung nur auf demselben Server schützt nicht vor dem Verlust des Servers.
- **Zusätzlich:** Snapshots beim Hoster (falls angeboten) als schnelle Rückfallebene vor Updates.

## 11.5 Wiederherstellung (vierteljährlich üben!)

1. Neuen Server wie in 11.2 einrichten (Schritte 1–8), mit **derselben oder neueren** Programmversion.
2. Sicherungsdatei und geheimen Schlüssel auf den Server kopieren.
3. `sh wiederherstellen.sh gemeinsam-stark_DATUM.tar.gz.age gemeinsam-stark-sicherung.key` und mit `JA` bestätigen.
4. Den geheimen Schlüssel danach **wieder vom Server löschen**.
5. In der App anmelden und Gruppen sowie Nachrichten prüfen. Passwörter und Zwei-Faktor-Einstellungen bleiben erhalten.
   Alle Mitglieder müssen sich einmal neu anmelden.

## 11.6 Aktualisieren

- **Neue Version der App** (z. B. nach einer Weiterentwicklung):
  1. Neue Dateien auf den Server bringen.
  2. `sh sicherung.sh` ausführen.
  3. `sh installieren.sh` ausführen. Es baut die App neu und spielt **nur neue** Datenbank-Änderungen ein, jede genau einmal.
  4. Die geheimen Schlüssel bleiben erhalten.
- **Sicherheitsupdates des Betriebssystems:** automatisch, Neustart bei Bedarf nachts um 04:30 Uhr.
- **Neue Supabase-Version** (ca. alle paar Monate prüfen, bei Sicherheitsmeldungen sofort):
  1. Sicherung und Snapshot anlegen.
  2. Hinweise im Supabase-CHANGELOG lesen.
  3. Im Ordner `ZIEL/supabase` mit dem offiziellen Skript aktualisieren:
     `sh update.sh --dry-run`, danach `sh update.sh`.
  4. Danach `sh installieren.sh` ausführen.
  5. Bei Problemen den Snapshot zurückspielen.

  Diesen Schritt bitte erst in einer Testkopie ausprobieren. Er wurde hier **nicht** getestet, weil es noch keine neuere Version gab.

## 11.7 Wartungsplan

| Wann | Was |
|---|---|
| wöchentlich | `sh zustand.sh` (Dienste, Erreichbarkeit, Speicherplatz, Alter der letzten Sicherung, Zeitsteuerung, offene Fälle) |
| monatlich | Anmeldeversuche und fail2ban-Sperren ansehen; Supabase-Sicherheitsmeldungen prüfen |
| vierteljährlich | **Wiederherstellung auf einem Testserver üben**; Liste der Personen mit SSH-Zugang prüfen |
| jährlich | Schlüssel und Passwörter der betreuenden Personen prüfen; AVV und Hoster-Vertrag prüfen |

Empfehlenswert ist zusätzlich ein externer Erreichbarkeits-Check, der bei Ausfall eine Mail schickt (EU-Anbieter wählen).

## 11.8 Notfälle

- **Server nicht erreichbar:** Status beim Hoster prüfen → `sh zustand.sh` → `cd ZIEL/supabase && docker compose up -d`.
- **Verdacht auf Einbruch:**
  1. Server vom Netz nehmen (Firewall beim Hoster).
  2. Neuen Server aufsetzen und die **letzte saubere Sicherung** einspielen.
  3. Alle Schlüssel neu erzeugen (passiert bei einer Neuinstallation automatisch).
  4. Alle Mitglieder zum Passwortwechsel auffordern.
  5. Meldepflicht prüfen: innerhalb von 72 Stunden an die Aufsichtsbehörde (Art. 33 DSGVO). Rechtlich beraten lassen.
- **Gründerkonto verloren:** `private.ops_recover_founder(...)` über die Datenbank (Kapitel 5). Nur durch die betreuende Person, mit Begründung.

## 11.9 Kosten (Schätzung, Stand Dezember 2026)

| Posten | pro Monat |
|---|---|
| Server 4 vCPU / 8 GB in Deutschland | ca. 10–40 € (Preise 2026 stark gestiegen, je nach Anbieter sehr unterschiedlich) |
| Zusätzlicher Speicherplatz für Sicherungen | ca. 3–5 € |
| Domain und Mail-Paket | ca. 1–5 € |
| **Summe** | **ca. 15–50 €**, bis einige tausend Mitglieder weitgehend unabhängig von der Mitgliederzahl |

Dazu kommt die Arbeitszeit der betreuenden Person.

## 11.10 Was getestet wurde und was nicht

**Getestet am 19.12.2026 in einer Testumgebung** mit Docker 29, Supabase `self-hosted/v0.8.6` und dem Test-Postfach Mailpit:

| Prüfung | Ergebnis |
|---|---|
| Erstinstallation mit `installieren.sh` | ✅ |
| Erneutes Ausführen als Aktualisierung (nur neue Datenbank-Änderung eingespielt, App neu gebaut) | ✅ |
| Nur 80/443 öffentlich; Datenbank, Pooler und Verwaltung nicht erreichbar; gesperrte Pfade liefern 404 | ✅ |
| Sicherheitsfunktionen laufen **nicht** mit Superuser-Rechten (wie in der Cloud) | ✅ |
| Registrierung im Browser mit **echter Bestätigungs-Mail**, Aufnahmeantrag, Freischaltung durch den Gründer | ✅ |
| Gründer: Verwaltung ohne Zwei-Faktor gesperrt, mit TOTP-Code freigegeben | ✅ |
| **Live-Chat zwischen zwei Browsern** (dreimal hintereinander stabil) | ✅ |
| Geplante Ankündigung wird von der Zeitsteuerung veröffentlicht | ✅ (nach Fehlerbehebung, s. u.) |
| Konto-Löschung in der App über die Serverfunktion | ✅ |
| Sicherung → Server komplett gelöscht → Neuinstallation → Wiederherstellung: alle Zahlen identisch, Anmeldung und Live-Chat funktionieren | ✅ |

**In dieser Umgebung nicht prüfbar:**
- `server-vorbereiten.sh` (Firewall, SSH, automatische Updates): Dafür braucht es einen echten Ubuntu-Server.
- Echtes Let's-Encrypt-Zertifikat: Im Test lief ein lokales Zertifikat für `localhost`.
- Zustellung über das SMTP-Postfach des Hosters, einschließlich Spam-Einstufung.
- Externe Sicherungskopie per rsync.
- Supabase-Versionswechsel.

Diese Punkte bei der ersten echten Einrichtung gemeinsam durchgehen.

**Durch die Servertests gefundene und behobene Fehler:**
1. **Geplante Ankündigungen** wurden nie veröffentlicht, weil die Zeitsteuerung an der Rechteprüfung scheiterte.
   Behoben in Migration `…05`, mit zwei neuen Datenbanktests. Neu: Wurde der verfassenden Person das Recht inzwischen
   entzogen, wird die Ankündigung nicht veröffentlicht und als Sicherheitsereignis protokolliert.
2. **Live-Chat:** Nachrichten, die genau beim Verbindungsaufbau oder nach einem Verbindungsabbruch (z. B. Handy im
   Hintergrund) eintrafen, konnten verloren gehen. Jetzt holt der Chat verpasste Nachrichten automatisch nach.
3. **Installationsskript:** Zu strenge Dateirechte verhinderten den Datenbankstart. Nach der zweiten Aktualisierung hätte
   der Webserver einen gelöschten App-Ordner ausgeliefert. Beides behoben.
4. **Ungültige E-Mail-Adressen** zeigten nur „Das hat leider nicht geklappt“. Jetzt erscheint ein verständlicher Hinweis.

**Wiederholen:** `ZIEL=… sh tests/server/starten.sh` gegen einen Test-Server, **niemals gegen den echten Server**,
denn der Test legt Konten an und löscht sie.
