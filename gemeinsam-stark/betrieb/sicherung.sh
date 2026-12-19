#!/bin/sh
# Gemeinsam Stark – verschlüsselte Datensicherung (täglich per Zeitplan, siehe docs/11-eigener-server.md).
#
# Gesichert werden: alle Inhalte der Datenbank (Konten, Profile, Gruppen, Nachrichten, Ankündigungen,
# Moderation, Protokolle), hochgeladene Dateien (z. B. Gruppenlogos) und die Server-Einstellungen (.env).
# Alles wird mit dem ÖFFENTLICHEN age-Schlüssel verschlüsselt. Der geheime Schlüssel liegt NICHT auf
# dem Server, sondern offline beim Gründer (z. B. ausgedruckt im Tresor und auf einem USB-Stick).
#
# Aufruf: sh sicherung.sh
set -eu
HIER=$(cd "$(dirname "$0")" && pwd)
set -a; . "$HIER/einstellungen.env"; set +a
: "${SICHERUNG_SCHLUESSEL:?SICHERUNG_SCHLUESSEL (öffentlicher age-Schlüssel, beginnt mit age1...) fehlt in einstellungen.env}"
SB="$ZIEL/supabase"
ORDNER="${SICHERUNG_ORDNER:-$ZIEL/sicherungen}"
BEHALTEN_TAGE="${SICHERUNG_TAGE:-14}"
mkdir -p "$ORDNER"; chmod 700 "$ORDNER"
STEMPEL=$(date +%Y-%m-%d_%H%M)
ARBEIT=$(mktemp -d); trap 'rm -rf "$ARBEIT"' EXIT

# Datenbank-Inhalte (nur Daten – die Struktur kommt bei der Wiederherstellung aus den Migrationen)
docker exec supabase-db pg_dump -U supabase_admin -d postgres --data-only --no-owner --no-privileges \
  --schema=public --schema=auth --schema=storage \
  --exclude-table=auth.schema_migrations --exclude-table=storage.migrations \
  > "$ARBEIT/daten.sql" 2> "$ARBEIT/pg_dump.log" || { cat "$ARBEIT/pg_dump.log"; exit 1; }
# Sicherheitsprüfung: leere oder abgebrochene Sicherung erkennen
grep -q 'COPY public.profiles' "$ARBEIT/daten.sql" || { echo "FEHLER: Sicherung unvollständig"; exit 1; }
# Welche Datenbank-Änderungen eingespielt waren (für die Wiederherstellung)
docker exec supabase-db psql -U postgres -tAc "select datei from betrieb.eingespielt order by datei" > "$ARBEIT/eingespielt.txt"
# Hochgeladene Dateien und Server-Einstellungen
tar -C "$SB/volumes" -cf "$ARBEIT/dateien.tar" storage
cp "$SB/.env" "$ARBEIT/server.env"

DATEI="$ORDNER/gemeinsam-stark_$STEMPEL.tar.gz.age"
tar -C "$ARBEIT" -czf - daten.sql eingespielt.txt dateien.tar server.env | age -r "$SICHERUNG_SCHLUESSEL" -o "$DATEI"
chmod 600 "$DATEI"
echo "Sicherung erstellt: $DATEI ($(du -h "$DATEI" | cut -f1))"

# Alte Sicherungen löschen
find "$ORDNER" -name 'gemeinsam-stark_*.tar.gz.age' -mtime +"$BEHALTEN_TAGE" -delete

# Optional: Kopie an einen zweiten Ort (z. B. Speicherplatz bei einem anderen Anbieter), per SSH/rsync.
# SICHERUNG_EXTERN=benutzer@server:/pfad   (SSH-Schlüssel muss eingerichtet sein)
if [ -n "${SICHERUNG_EXTERN:-}" ]; then
  rsync -a --delete -e "ssh -o BatchMode=yes" "$ORDNER/" "$SICHERUNG_EXTERN/" && echo "Kopie übertragen nach $SICHERUNG_EXTERN"
fi
