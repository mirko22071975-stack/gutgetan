# Bereitstellung (Hosting)

> Vor der Einrichtung bitte gemeinsam entscheiden: Hosting-Anbieter, Domain, Datenbank-Anbieter, ggf. KI-Anbieter (alle kostenpflichtig bzw. vertragsrelevant – siehe [KOSTEN.md](KOSTEN.md)).

## Empfohlene Variante: ein EU-Server mit Docker

Voraussetzungen: Linux-Server in der EU (Auftragsverarbeitungsvertrag mit dem Anbieter abschließen), Docker + Docker Compose, eine Domain mit DNS-Eintrag auf den Server.

```bash
git clone <repository> && cd <repository>/postpilot-one
cp .env.example .env
# .env bearbeiten:
#   APP_URL=https://app.ihre-domain.de
#   TOKEN_ENCRYPTION_KEY=$(node -e "console.log(require('crypto').randomBytes(32).toString('base64'))")
#   CRON_SECRET=<langer Zufallswert>
#   POSTGRES_PASSWORD=<langer Zufallswert>
#   ALLOW_REGISTRATION=false   (nach Anlegen des eigenen Kontos)
docker compose up -d --build
docker compose logs -f app   # Migrationen laufen beim ersten Zugriff automatisch
```

Die App lauscht nur auf `127.0.0.1:3000`. Davor gehört ein Reverse Proxy mit HTTPS, z. B. Caddy (automatische Let’s-Encrypt-Zertifikate):

```
# /etc/caddy/Caddyfile
app.ihre-domain.de {
  request_body {
    max_size 1100MB
  }
  reverse_proxy 127.0.0.1:3000
}
```

Wichtig:
- `TOKEN_ENCRYPTION_KEY` **sicher aufbewahren** (z. B. Passwortmanager). Ohne ihn lassen sich gespeicherte Plattform-Token nicht mehr entschlüsseln (Konten müssen dann neu verbunden werden). Nie ins Repository.
- Zeitzone im Container ist `Europe/Berlin` (Kalender, Planung).
- Die App muss **dauerhaft laufen** (keine reinen „Serverless“-Funktionen): Uploads großer Videos und Veröffentlichungen dauern länger als typische Funktionslimits.

## Zeitplaner (Cron)

Geplante Veröffentlichungen werden ausgeführt, wenn `/api/cron/publish` aufgerufen wird. Auf dem Server z. B. per `crontab -e`:

```
* * * * * curl -fsS -X POST -H "Authorization: Bearer <CRON_SECRET>" https://app.ihre-domain.de/api/cron/publish > /dev/null
```

Der Endpunkt verarbeitet nur fällige API-Aufträge; manuelle Plattformen bleiben bei „Manuelle Aktion erforderlich“. Ohne gültiges Geheimnis antwortet er mit 401.

## Datensicherung

- **Datenbank** täglich: `docker compose exec -T db pg_dump -U postpilot postpilot | gzip > backup-$(date +%F).sql.gz`
- **Medien**: Volume `media` (Pfad über `docker volume inspect`) z. B. mit `restic` verschlüsselt auf einen externen Speicher in der EU sichern.
- Wiederherstellung regelmäßig testen. Backups enthalten personenbezogene Daten → verschlüsselt und zugriffsbeschränkt aufbewahren, Löschfristen festlegen.

## Updates

```bash
git pull && docker compose up -d --build
```
Neue Migrationen (`db/migrations/*.sql`) werden beim Start automatisch und nur einmal ausgeführt. Vorher sichern.

## Alternative: verwaltete Dienste

| Teil | Möglichkeit | Hinweis |
|---|---|---|
| App | Container-Hosting mit dauerhaftem Prozess und Volume (z. B. Fly.io, Railway, Render, Hetzner/Netcup-VPS) | Region EU wählen; FFmpeg ist im Docker-Abbild enthalten |
| Datenbank | Supabase (Region EU), Neon | `DATABASE_URL` setzen; Verbindung mit SSL |
| Medien | aktuell lokales Volume | S3-kompatibler Speicher ist vorbereitet, aber noch nicht umgesetzt ([OFFENE-PUNKTE.md](OFFENE-PUNKTE.md)) |

Reines Vercel/Netlify ist für Phase 1 **nicht geeignet** (kein dauerhaftes Dateisystem, Funktionslaufzeit- und Größenlimits für Uploads, kein FFmpeg ohne Zusatzaufwand).

## Checkliste vor dem Livegang

- [ ] HTTPS aktiv, `APP_URL` mit `https://`
- [ ] Datenschutzerklärung und Impressum (Vorlagen unter `/legal/…`) **rechtlich geprüft** und ausgefüllt
- [ ] `ALLOW_REGISTRATION=false`, solange keine öffentliche Nutzung geplant ist
- [ ] Backups eingerichtet und getestet
- [ ] Cron eingerichtet
- [ ] OAuth-Weiterleitungs-URIs in Google/Pinterest auf die echte Domain umgestellt
- [ ] `/api/health` liefert `{"ok":true}`
