#!/bin/sh
# Gemeinsam Stark – Installation und Aktualisierung auf dem eigenen Server.
#
# Aufruf (als root, im Ordner gemeinsam-stark/betrieb):
#   sh installieren.sh
#
# Das Skript kann gefahrlos mehrfach ausgeführt werden:
# - Beim ersten Mal: lädt die offizielle Supabase-Docker-Einrichtung (fest geprüfte Version),
#   erzeugt alle geheimen Schlüssel NUR auf diesem Server, baut die App und spielt die Datenbank ein.
# - Danach: baut die App neu und spielt nur neue Datenbank-Änderungen ein. Schlüssel bleiben erhalten.
set -eu

HIER=$(cd "$(dirname "$0")" && pwd)
PROJEKT=$(cd "$HIER/.." && pwd)

[ -f "$HIER/einstellungen.env" ] || { echo "Fehlt: $HIER/einstellungen.env (Vorlage: einstellungen.env.beispiel)"; exit 1; }
set -a; . "$HIER/einstellungen.env"; set +a
: "${DOMAIN:?DOMAIN fehlt}" "${SMTP_HOST:?SMTP_HOST fehlt}" "${SMTP_PASS:?SMTP_PASS fehlt}" "${ZIEL:?}" "${SUPABASE_VERSION:?}"
GS_MAILS_PRO_STUNDE=${GS_MAILS_PRO_STUNDE:-30}
if [ -n "${GS_COMPOSE_ZUSATZ:-}" ] && [ ! -f "$ZIEL/supabase/$GS_COMPOSE_ZUSATZ" ]; then
  echo "Fehlt: $ZIEL/supabase/$GS_COMPOSE_ZUSATZ (GS_COMPOSE_ZUSATZ)"; [ -f "$ZIEL/supabase/.env" ] && exit 1
fi

for p in docker git openssl; do command -v $p >/dev/null || { echo "Programm fehlt: $p (siehe server-vorbereiten.sh)"; exit 1; }; done
docker compose version >/dev/null 2>&1 || { echo "docker compose fehlt"; exit 1; }

SB="$ZIEL/supabase"

mkdir -p "$ZIEL"

# 1. Offizielle Supabase-Einrichtung (nur beim ersten Mal)
if [ ! -f "$SB/.env" ]; then
  echo "== Lade Supabase-Einrichtung $SUPABASE_VERSION"
  TMP=$(mktemp -d)
  git clone -q --depth 1 --branch "$SUPABASE_VERSION" --filter=blob:none --sparse https://github.com/supabase/supabase.git "$TMP/sb"
  git -C "$TMP/sb" sparse-checkout set docker
  mkdir -p "$SB" && cp -a "$TMP/sb/docker/." "$SB/" && rm -rf "$TMP"
  echo "$SUPABASE_VERSION" > "$SB/.gemeinsam-stark-basis"
  cp "$SB/.env.example" "$SB/.env"
  (cd "$SB" && sh utils/generate-keys.sh --update-env >/dev/null && rm -f .env.old)
  echo "   Geheime Schlüssel wurden auf diesem Server erzeugt ($SB/.env)."
fi
chmod 600 "$SB/.env"

# 2. Einstellungen in die .env übernehmen (Schlüssel bleiben unverändert)
setze() { # setze NAME WERT
  if grep -q "^$1=" "$SB/.env"; then
    python3 - "$SB/.env" "$1" "$2" <<'PY'
import sys
pfad, name, wert = sys.argv[1:4]
zeilen = open(pfad).read().split('\n')
zeilen = [f'{name}={wert}' if z.startswith(name + '=') else z for z in zeilen]
open(pfad, 'w').write('\n'.join(zeilen))
PY
  else
    printf '%s=%s\n' "$1" "$2" >> "$SB/.env"
  fi
}
command -v python3 >/dev/null || { echo "Programm fehlt: python3"; exit 1; }
# GS_COMPOSE_ZUSATZ: optionale weitere Compose-Datei (z. B. für die lokale Testumgebung), sonst leer
setze COMPOSE_FILE "docker-compose.yml:docker-compose.gemeinsam-stark.yml${GS_COMPOSE_ZUSATZ:+:$GS_COMPOSE_ZUSATZ}"
if [ "${GS_STUDIO:-aus}" = "an" ]; then setze COMPOSE_PROFILES verwaltung; else setze COMPOSE_PROFILES ""; fi
setze PROXY_DOMAIN "$DOMAIN"
setze SUPABASE_PUBLIC_URL "https://$DOMAIN"
setze API_EXTERNAL_URL "https://$DOMAIN/auth/v1"
setze SITE_URL "https://$DOMAIN"
setze ADDITIONAL_REDIRECT_URLS "https://$DOMAIN/**"
setze DISABLE_SIGNUP false
setze ENABLE_EMAIL_SIGNUP true
setze ENABLE_EMAIL_AUTOCONFIRM false
setze ENABLE_ANONYMOUS_USERS false
setze ENABLE_PHONE_SIGNUP false
setze SMTP_HOST "$SMTP_HOST"
setze SMTP_PORT "$SMTP_PORT"
setze SMTP_USER "$SMTP_USER"
setze SMTP_PASS "$SMTP_PASS"
setze SMTP_ADMIN_EMAIL "$SMTP_ABSENDER"
setze SMTP_SENDER_NAME "$SMTP_NAME"
setze GS_MAILS_PRO_STUNDE "$GS_MAILS_PRO_STUNDE"
setze OPENAI_API_KEY ""
setze FUNCTIONS_VERIFY_JWT false
setze PGRST_DB_MAX_ROWS 500

# 3. Unsere Dateien
mkdir -p "$SB/gemeinsam-stark"
cp "$HIER/docker-compose.gemeinsam-stark.yml" "$SB/docker-compose.gemeinsam-stark.yml"
cp "$HIER/Caddyfile" "$SB/gemeinsam-stark/Caddyfile"
rm -rf "$SB/volumes/functions/konto-loeschen" "$SB/volumes/functions/hello"
cp -r "$PROJEKT/supabase/functions/konto-loeschen" "$SB/volumes/functions/konto-loeschen"

# 4. App bauen (in einem Node-Container – auf dem Server muss kein Node installiert sein)
ANON_KEY=$(grep '^ANON_KEY=' "$SB/.env" | cut -d= -f2-)
echo "== Baue die App"
BAU=$(mktemp -d)
( cd "$PROJEKT" && tar --exclude=node_modules --exclude=dist --exclude=betrieb -cf - . ) | tar -xf - -C "$BAU"
# GS_BAU_DOCKER_ARGS: nur nötig, wenn der Server einen Web-Proxy braucht (sonst leer lassen).
docker run --rm ${GS_BAU_DOCKER_ARGS:-} -v "$BAU:/bau" -w /bau \
  -e VITE_SUPABASE_URL="https://$DOMAIN" -e VITE_SUPABASE_ANON_KEY="$ANON_KEY" \
  node:22-alpine sh -c "npm ci --no-audit --no-fund --loglevel=error && npx vite build --logLevel warn"
rm -rf "$SB/gemeinsam-stark/app.neu" && cp -r "$BAU/dist" "$SB/gemeinsam-stark/app.neu"
rm -rf "$SB/gemeinsam-stark/app.alt"; [ -d "$SB/gemeinsam-stark/app" ] && mv "$SB/gemeinsam-stark/app" "$SB/gemeinsam-stark/app.alt"
mv "$SB/gemeinsam-stark/app.neu" "$SB/gemeinsam-stark/app"
chmod -R a+rX "$SB/gemeinsam-stark"
rm -rf "$BAU"

# 5. Dienste starten
echo "== Starte Dienste"
cd "$SB"
docker compose pull -q || echo "   Warnung: Herunterladen nicht vollständig möglich – vorhandene Versionen werden verwendet."
docker compose up -d --remove-orphans
# Verwaltungsoberfläche abgeschaltet? Dann auch einen früher gestarteten Studio-Dienst beenden.
[ "${GS_STUDIO:-aus}" = "an" ] || docker compose --profile verwaltung rm -sf studio meta >/dev/null 2>&1 || true
echo "   Warte auf die Datenbank ..."
i=0; until docker exec supabase-db pg_isready -U postgres -h localhost >/dev/null 2>&1; do i=$((i+1)); [ $i -gt 60 ] && { echo "Datenbank startet nicht"; exit 1; }; sleep 2; done
# Auth und Storage legen beim Start ihre Tabellen an – darauf warten
i=0; until docker exec supabase-db psql -U postgres -tAc "select to_regclass('auth.users') is not null and to_regclass('storage.buckets') is not null" 2>/dev/null | grep -q t; do i=$((i+1)); [ $i -gt 90 ] && { echo "Auth/Storage nicht bereit"; exit 1; }; sleep 2; done

# 6. Datenbank-Änderungen einspielen (jede Datei genau einmal, jeweils als eine Transaktion)
sql() { docker exec -i supabase-db psql -U postgres -d postgres -v ON_ERROR_STOP=1 -q "$@"; }
sql -c "create schema if not exists betrieb; revoke all on schema betrieb from public;
        create table if not exists betrieb.eingespielt (datei text primary key, am timestamptz not null default now());"
spiele_ein() { # spiele_ein DATEI NAME
  if [ "$(sql -tAc "select count(*) from betrieb.eingespielt where datei = '$2'")" = "0" ]; then
    echo "   spiele ein: $2"
    { cat "$1"; printf "\ninsert into betrieb.eingespielt(datei) values ('%s');\n" "$2"; } | sql -1
  fi
}
for f in "$PROJEKT"/supabase/migrations/*.sql; do spiele_ein "$f" "$(basename "$f")"; done
spiele_ein "$PROJEKT/supabase/seed.sql" "seed.sql"

# 7. Zeitgesteuerte Ankündigungen (jede Minute)
sql -c "create extension if not exists pg_cron;"
sql -c "select cron.schedule('geplante-ankuendigungen', '* * * * *', \$\$select private.ops_publish_due_announcements()\$\$);" >/dev/null
# Löschfristen (täglich 03:41): abgelehnte Anträge, alte Sicherheitsereignisse und Fälle, Anmeldeprotokolle mit IP-Adressen
sql -c "select cron.schedule('loeschfristen', '41 3 * * *', \$\$select private.ops_aufraeumen()\$\$);" >/dev/null

# Edge Function und Webserver-Einstellungen neu laden
docker compose restart functions >/dev/null
docker exec gemeinsam-stark-caddy caddy reload --config /srv/gs/Caddyfile --adapter caddyfile >/dev/null 2>&1 || docker compose restart caddy >/dev/null

# Tägliche Datensicherung um 03:17 (nur wenn ein Sicherungsschlüssel eingetragen ist)
# Protokolle der Dienste (enthalten IP-Adressen) werden wöchentlich geleert: höchstens 7 Tage alt.
if [ -d /etc/cron.d ] && [ "$(id -u)" = "0" ]; then
  {
    printf 'SHELL=/bin/sh\nPATH=/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin\n'
    printf '53 3 * * 0 root find /var/lib/docker/containers -name "*-json.log.*" -delete; truncate -s 0 /var/lib/docker/containers/*/*-json.log\n'
    if [ -n "${SICHERUNG_SCHLUESSEL:-}" ]; then
      printf '17 3 * * * root sh %s/sicherung.sh >> /var/log/gemeinsam-stark-sicherung.log 2>&1\n' "$HIER"
    fi
  } > /etc/cron.d/gemeinsam-stark
  echo "   Protokolle werden wöchentlich geleert (sonntags 03:53 Uhr)."
fi
if [ -n "${SICHERUNG_SCHLUESSEL:-}" ]; then
  echo "   Tägliche Datensicherung eingerichtet (03:17 Uhr)."
else
  echo "   Hinweis: Noch keine automatische Datensicherung – SICHERUNG_SCHLUESSEL in einstellungen.env eintragen."
fi

echo
echo "== Fertig. Die App ist erreichbar unter: https://$DOMAIN"
echo "   Nächster Schritt (nur beim ersten Mal): siehe docs/11-eigener-server.md, Abschnitt 'Gründerkonto'."
