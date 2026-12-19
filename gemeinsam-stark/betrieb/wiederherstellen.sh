#!/bin/sh
# Gemeinsam Stark – Wiederherstellung aus einer verschlüsselten Sicherung.
#
# ACHTUNG: Überschreibt ALLE Inhalte der laufenden Installation mit dem Stand der Sicherung.
#
# Ablauf (z. B. auf einem neuen Server):
#   1. Server vorbereiten und installieren.sh ausführen (frische Installation).
#   2. sh wiederherstellen.sh <sicherungsdatei.tar.gz.age> <datei-mit-geheimem-age-schlüssel>
# Der geheime Schlüssel wird nur für diesen Vorgang gebraucht – danach wieder vom Server entfernen.
set -eu
HIER=$(cd "$(dirname "$0")" && pwd)
set -a; . "$HIER/einstellungen.env"; set +a
DATEI=${1:?Sicherungsdatei angeben}; SCHLUESSEL=${2:?Datei mit geheimem age-Schlüssel angeben}
SB="$ZIEL/supabase"
ARBEIT=$(mktemp -d); trap 'rm -rf "$ARBEIT"' EXIT

age -d -i "$SCHLUESSEL" "$DATEI" | tar -C "$ARBEIT" -xzf -
[ -s "$ARBEIT/daten.sql" ] || { echo "FEHLER: Sicherung enthält keine Daten"; exit 1; }

# Passen die Datenbank-Änderungen zusammen? Die Installation muss mindestens den Stand der Sicherung haben.
docker exec supabase-db psql -U postgres -tAc "select datei from betrieb.eingespielt order by datei" > "$ARBEIT/jetzt.txt"
if ! awk 'NR==FNR{j[$0]=1;next} !($0 in j){print "fehlt: " $0; f=1} END{exit f}' "$ARBEIT/jetzt.txt" "$ARBEIT/eingespielt.txt"; then
  echo "FEHLER: Die Installation ist älter als die Sicherung. Erst die passende Programmversion installieren."; exit 1
fi

printf 'Alle aktuellen Inhalte werden durch die Sicherung ersetzt. Zum Fortfahren JA eingeben: '
read -r ANTWORT; [ "$ANTWORT" = "JA" ] || { echo "Abgebrochen."; exit 1; }

echo "== Datenbank-Inhalte zurückspielen"
{
  echo "set session_replication_role = replica;"
  docker exec supabase-db psql -U supabase_admin -d postgres -tAc "
    select 'truncate table ' || string_agg(format('%I.%I', schemaname, tablename), ', ') || ' cascade;'
      from pg_tables
     where schemaname in ('public', 'auth', 'storage')
       and (schemaname, tablename) not in (('auth', 'schema_migrations'), ('storage', 'migrations'))"
  cat "$ARBEIT/daten.sql"
  echo "set session_replication_role = origin;"
} | docker exec -i supabase-db psql -U supabase_admin -d postgres -v ON_ERROR_STOP=1 -q -1

echo "== Dateien zurückspielen"
rm -rf "$SB/volumes/storage.vorher"; mv "$SB/volumes/storage" "$SB/volumes/storage.vorher"
tar -C "$SB/volumes" -xf "$ARBEIT/dateien.tar"
cp "$ARBEIT/server.env" "$SB/server.env.aus-sicherung"; chmod 600 "$SB/server.env.aus-sicherung"

cd "$SB" && docker compose restart storage auth rest realtime >/dev/null
echo "== Fertig. Bitte in der App prüfen (Anmelden, Gruppen, Nachrichten)."
echo "   Die Einstellungen des alten Servers liegen zum Vergleich in $SB/server.env.aus-sicherung"
echo "   (Hinweis: Mit neuen Schlüsseln müssen sich alle Mitglieder einmal neu anmelden – Passwörter bleiben gültig.)"
