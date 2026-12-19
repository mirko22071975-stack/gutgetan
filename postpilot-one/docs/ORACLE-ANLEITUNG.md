# PostPilot One kostenlos auf Oracle Cloud einrichten

Dauer: ca. 45–60 Minuten. Kosten: 0 € (Oracle „Always Free“).
Sie brauchen: einen Computer (Windows oder Mac), Ihr Handy, eine Kreditkarte (nur zur Identitätsprüfung – Oracle belastet sie laut eigenen Angaben nicht, solange Sie nicht freiwillig auf ein bezahltes Konto umstellen).

> Hinweis: Oracle ändert die Oberfläche gelegentlich. Wenn ein Knopf anders heißt, nach dem sinngemäßen Begriff suchen. Die Oberfläche kann je nach Browser deutsch oder englisch sein – beide Begriffe stehen unten.

---

## Schritt 1 – Kostenloses Oracle-Konto anlegen

1. Im Browser öffnen: **oracle.com/cloud/free** → **„Kostenlos starten“ / „Start for free“**.
2. E-Mail, Land (Deutschland) und Name eingeben, E-Mail bestätigen.
3. **Home Region / Ausgangsregion: „Germany Central (Frankfurt)“** wählen.
   ⚠️ Die Region lässt sich später **nicht ändern**, und kostenlose Server gibt es nur in dieser Region.
4. Kreditkarte zur Prüfung eingeben (eventuell erscheint eine kleine Testbuchung, die wieder storniert wird).
5. Warten, bis die E-Mail „Your account is ready“ kommt (manchmal bis zu einigen Stunden).

**Nicht** auf „Upgrade“ / „Pay As You Go“ umstellen – dann wären Kosten möglich.

## Schritt 2 – Den Server erstellen

1. In der Oracle-Konsole anmelden: **cloud.oracle.com**.
2. Menü (☰ oben links) → **Compute** → **Instances / Instanzen** → **Create instance / Instanz erstellen**.
3. **Name:** `postpilot`
4. **Image and shape / Image und Ausprägung** → bei *Image* auf **Change image / Image ändern** → **Ubuntu** → **Canonical Ubuntu 24.04** (nicht „Minimal“) → auswählen.
5. Bei *Shape* auf **Change shape / Ausprägung ändern** → **Ampere** → **VM.Standard.A1.Flex** → **2 OCPUs** und **12 GB Speicher** einstellen → auswählen.
   Rechts sollte „Always Free-eligible“ stehen.
6. **Networking / Netzwerk:** „Create new virtual cloud network“ und „Create new public subnet“ lassen. **„Assign a public IPv4 address“ muss eingeschaltet sein.**
7. **Add SSH keys / SSH-Schlüssel:** **„Generate a key pair for me“** → **„Save private key“** klicken.
   Die heruntergeladene Datei (z. B. `ssh-key-2026-12-20.key`) **gut aufbewahren** – ohne sie kommen Sie nicht auf den Server.
8. **Boot volume:** Haken bei „Specify a custom boot volume size“ und **100 GB** eintragen (kostenlos sind insgesamt 200 GB).
9. **Create / Erstellen** klicken. Nach 1–3 Minuten steht der Status auf **Running / Wird ausgeführt**.
10. Auf der Seite der Instanz die **Public IP address / Öffentliche IP-Adresse** notieren (z. B. `141.147.12.34`).

**Meldung „Out of capacity“?** Das ist bei kostenlosen Servern häufig. Unter *Placement* eine andere *Availability Domain* (AD-1/2/3) wählen oder es zu einer anderen Tageszeit (früh morgens) erneut versuchen.

## Schritt 3 – Webzugriff (Ports 80 und 443) erlauben

1. Auf der Instanzseite beim Eintrag **Subnet** (unter *Primary VNIC* bzw. im Reiter *Networking*) auf den Subnet-Namen klicken.
2. Unter **Security Lists / Sicherheitslisten** die **Default Security List** öffnen.
3. **Add Ingress Rules / Ingress-Regeln hinzufügen**:
   - Source CIDR: `0.0.0.0/0` · IP Protocol: **TCP** · Destination Port Range: `80` → **Add / Hinzufügen**
4. Dasselbe noch einmal mit Destination Port Range `443`.

## Schritt 4 – Mit dem Server verbinden

**Windows:** Startmenü → „PowerShell“ öffnen. **Mac:** Programm „Terminal“ öffnen.
Ersetzen Sie Pfad und IP durch Ihre Werte:

```
ssh -i "C:\Users\IhrName\Downloads\ssh-key-2026-12-20.key" ubuntu@141.147.12.34
```
(Mac: `ssh -i ~/Downloads/ssh-key-2026-12-20.key ubuntu@141.147.12.34` – vorher einmal `chmod 600 ~/Downloads/ssh-key-*.key`)

Frage „Are you sure you want to continue connecting?“ → `yes` eingeben, Enter.

**Windows meldet „UNPROTECTED PRIVATE KEY FILE“?** Dann in PowerShell (Pfad anpassen):
```
icacls "C:\Users\IhrName\Downloads\ssh-key-2026-12-20.key" /inheritance:r /grant:r "$($env:USERNAME):(R)"
```
und die `ssh`-Zeile erneut ausführen.

Erfolgreich verbunden, wenn die Zeile mit `ubuntu@postpilot:~$` beginnt.

## Schritt 5 – PostPilot One installieren (zwei Befehle kopieren)

```
git clone --depth 1 -b claude/admiring-tesla-01o6r1 https://github.com/mirko22071975-stack/gutgetan.git ~/gutgetan
sudo bash ~/gutgetan/postpilot-one/deploy/oracle/postpilot.sh installieren
```

Das Skript installiert Docker, öffnet die Firewall des Servers, erzeugt eigene geheime Schlüssel, baut die App und richtet HTTPS, Zeitplaner und tägliche Sicherung ein. Das dauert beim ersten Mal **5–15 Minuten**.
Am Ende erscheint Ihre Adresse, z. B. **https://141-147-12-34.sslip.io** (kostenlose Adresse, die aus Ihrer IP gebildet wird – keine Anmeldung nötig).

## Schritt 6 – App aufs Handy holen

1. Die Adresse auf dem Handy öffnen und **Konto registrieren**.
2. App installieren:
   - **Android (Chrome):** Menü ⋮ → **„App installieren“** bzw. „Zum Startbildschirm hinzufügen“.
   - **iPhone (Safari):** Teilen-Symbol → **„Zum Home-Bildschirm“**.
3. Danach auf dem Server die Registrierung für Fremde sperren:
   ```
   sudo bash ~/gutgetan/postpilot-one/deploy/oracle/postpilot.sh registrierung-aus
   ```

## Schritt 7 – Schlüssel sichern (wichtig!)

```
sudo cat ~/gutgetan/postpilot-one/.env
```
Den kompletten Inhalt in einen Passwortmanager kopieren. Er enthält die Schlüssel, mit denen Ihre Plattform-Zugänge verschlüsselt sind. Nicht per Mail/Chat verschicken.

---

## Pflege

| Was | Befehl (auf dem Server) |
|---|---|
| Läuft alles? | `sudo bash ~/gutgetan/postpilot-one/deploy/oracle/postpilot.sh status` |
| Neue Version einspielen | `sudo bash ~/gutgetan/postpilot-one/deploy/oracle/postpilot.sh aktualisieren` |
| Fehlerprotokoll | `sudo bash ~/gutgetan/postpilot-one/deploy/oracle/postpilot.sh protokoll` |
| Sicherung jetzt | `sudo bash ~/gutgetan/postpilot-one/deploy/oracle/postpilot.sh sicherung` |
| Andere Adresse/eigene Domain | `sudo bash ~/gutgetan/postpilot-one/deploy/oracle/postpilot.sh domain meine-adresse.de` |

**Sicherungen auf den eigenen Computer holen** (etwa monatlich, im PowerShell/Terminal des Computers, nicht auf dem Server):
```
scp -i "PFAD\ZUM\ssh-key.key" "ubuntu@141.147.12.34:/var/backups/postpilot/*.sql.gz" .
```
Die Sicherungen auf dem Server allein schützen nicht, falls Oracle den Server oder das Konto sperrt.

## Risiken des kostenlosen Angebots – ehrlich

- **Rückforderung bei Leerlauf:** Oracle darf kostenlose Server zurückholen, wenn sie 7 Tage lang kaum ausgelastet sind (CPU, Netzwerk und – bei Ampere – Arbeitsspeicher unter 20 %). Bei einer selten genutzten App ist das möglich.
  Ich habe bewusst **kein** Skript eingebaut, das künstlich Last erzeugt: Das würde die Regel umgehen und kann gegen Oracles Bedingungen verstoßen. Stattdessen: regelmäßige Sicherungen holen. Eine Neuinstallation dauert mit dieser Anleitung unter einer Stunde.
- **Kontoaktivität:** Melden Sie sich vorsorglich etwa einmal im Monat in der Oracle-Konsole an.
- **Bedingungen können sich ändern** (Oracle hat das Gratis-Kontingent 2026 bereits halbiert).
- **Adresse sslip.io:** Kostenlos und ohne Anmeldung. Falls das HTTPS-Zertifikat nicht ausgestellt wird oder Google/Pinterest die Adresse bei der Anmeldung ablehnen, eine eigene Domain (ca. 10–20 €/Jahr) oder eine kostenlose DuckDNS-Adresse verwenden und mit dem Befehl `domain` umstellen.
