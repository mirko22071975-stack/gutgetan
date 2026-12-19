#!/bin/sh
# Startet den Ende-zu-Ende-Test gegen einen lokal mit betrieb/installieren.sh
# aufgesetzten Test-Server (DOMAIN=localhost, SMTP_HOST=mailpit, SMTP_PORT=1025).
# NICHT gegen den echten Server ausführen: Der Test legt Konten an und löscht sie.
set -eu
HIER=$(cd "$(dirname "$0")" && pwd)
: "${ZIEL:?ZIEL (Installationsordner des Test-Servers) setzen}"
docker rm -f mailpit >/dev/null 2>&1 || true
docker run -d --name mailpit --network supabase_default --network-alias mailpit -p 127.0.0.1:8025:8025 axllent/mailpit >/dev/null
sleep 2
CA=$(mktemp)
docker cp gemeinsam-stark-caddy:/data/caddy/pki/authorities/local/root.crt "$CA"
export GS_ANON_KEY=$(grep '^ANON_KEY=' "$ZIEL/supabase/.env" | cut -d= -f2-)
export GS_URL=https://localhost GS_MAILPIT=http://127.0.0.1:8025
export NODE_EXTRA_CA_CERTS="$CA"
export NODE_PATH="$(npm root -g)"
cd "$HIER/../.." && node --test --test-concurrency=1 tests/server/ende-zu-ende.mjs
