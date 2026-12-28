# PostPilot One auf einem netcup-Server einrichten

> **Wichtig (23.12.2026):** Der Server 62.83.192.46 ist für die App „Gemeinsam Stark“ reserviert. PostPilot One nur auf einem **eigenen, frischen** Server installieren – zwei Apps mit eigenem Webserver auf Port 80/443 stören sich gegenseitig.

Dauer: ca. 30–45 Minuten. Sie brauchen einen Computer (Windows oder Mac) und Ihr Handy.

> Bezeichnungen in den netcup-Oberflächen können sich ändern – dann nach dem sinngemäßen Begriff suchen.

## Schritt 1 – Zugangsdaten finden

Nach der Bestellung schickt netcup eine E-Mail mit den **Zugangsdaten zum Server Control Panel (SCP)**.
Im SCP (servercontrolpanel.de) sehen Sie Ihren Server mit seiner **IPv4-Adresse** (z. B. `152.53.12.34`).

## Schritt 2 – Betriebssystem prüfen / installieren

Empfohlen: **Ubuntu 24.04** (Debian 12 oder 13 funktioniert ebenfalls).

1. Im SCP Ihren Server anklicken → **Medien** → **Images**.
2. **Ubuntu 24.04** auswählen und installieren lassen (vorhandene Daten auf dem Server werden dabei gelöscht – bei einem neuen Server unkritisch).
3. Während der Installation wird ein **root-Passwort** angezeigt oder per E-Mail geschickt bzw. Sie legen es selbst fest. Notieren (Passwortmanager).

## Schritt 3 – Mit dem Server verbinden

**Windows:** Startmenü → „PowerShell“. **Mac:** Programm „Terminal“.

```
ssh root@152.53.12.34
```
(IP ersetzen.) Frage „Are you sure you want to continue connecting?“ → `yes` eingeben. Dann das root-Passwort eingeben (beim Tippen erscheinen keine Zeichen – das ist normal) und Enter.

Verbunden, wenn die Zeile mit `root@…:~#` beginnt.

## Schritt 4 – PostPilot One installieren (zwei Befehle kopieren)

```
apt-get update && apt-get install -y git
git clone --depth 1 -b claude/admiring-tesla-01o6r1 https://github.com/mirko22071975-stack/gutgetan.git ~/gutgetan
bash ~/gutgetan/postpilot-one/deploy/oracle/postpilot.sh installieren
```

Das Skript installiert Docker, erzeugt eigene geheime Schlüssel, baut die App und richtet HTTPS, Zeitplaner und tägliche Sicherung ein (**5–15 Minuten**).
Am Ende erscheint Ihre Adresse, z. B. **https://152-53-12-34.sslip.io** (kostenlose Adresse aus Ihrer IP, keine Anmeldung nötig).

## Schritt 5 – App aufs Handy holen

1. Adresse auf dem Handy öffnen, **Konto registrieren**.
2. Installieren: **Android (Chrome)** Menü ⋮ → „App installieren“ · **iPhone (Safari)** Teilen → „Zum Home-Bildschirm“.
3. Auf dem Server Registrierung für Fremde sperren:
   ```
   bash ~/gutgetan/postpilot-one/deploy/oracle/postpilot.sh registrierung-aus
   ```

## Schritt 6 – Schlüssel sichern

```
cat ~/gutgetan/postpilot-one/.env
```
Inhalt komplett in den Passwortmanager kopieren. Nicht per Mail/Chat verschicken.

## Schritt 7 – Datenschutz

Im netcup **Customer Control Panel (CCP)** den **Vertrag zur Auftragsverarbeitung (AVV)** abschließen – netcup bietet ihn online an. Erforderlich, sobald personenbezogene Daten (z. B. von Kooperationspartnern) verarbeitet werden.

## Pflege

| Was | Befehl (auf dem Server) |
|---|---|
| Läuft alles? | `bash ~/gutgetan/postpilot-one/deploy/oracle/postpilot.sh status` |
| Neue Version einspielen | `bash ~/gutgetan/postpilot-one/deploy/oracle/postpilot.sh aktualisieren` |
| Fehlerprotokoll | `bash ~/gutgetan/postpilot-one/deploy/oracle/postpilot.sh protokoll` |
| Sicherung jetzt | `bash ~/gutgetan/postpilot-one/deploy/oracle/postpilot.sh sicherung` |
| Eigene Domain verwenden | `bash ~/gutgetan/postpilot-one/deploy/oracle/postpilot.sh domain meine-adresse.de` |

Sicherungen liegen unter `/var/backups/postpilot/`. Etwa monatlich auf den eigenen Computer holen (im PowerShell/Terminal des Computers):
```
scp "root@152.53.12.34:/var/backups/postpilot/*.sql.gz" .
```

## Sicherheit (empfohlen, sobald alles läuft)

- Langes, einzigartiges root-Passwort verwenden (ändern mit `passwd`).
- Später Anmeldung per SSH-Schlüssel statt Passwort einrichten – dabei helfe ich gern Schritt für Schritt.
