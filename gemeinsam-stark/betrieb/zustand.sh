#!/bin/sh
# Gemeinsam Stark – schneller Gesundheitscheck des Servers (z. B. einmal pro Woche).
# Aufruf: sh zustand.sh
set -u
HIER=$(cd "$(dirname "$0")" && pwd)
set -a; . "$HIER/einstellungen.env"; set +a
SB="$ZIEL/supabase"; ORDNER="${SICHERUNG_ORDNER:-$ZIEL/sicherungen}"; PROBLEM=0
warn() { echo "  ⚠ $*"; PROBLEM=1; }

echo "== Dienste"
cd "$SB" && docker compose ps --format '{{.Name}}: {{.Status}}' | sed 's/^/  /'
docker compose ps --format '{{.Status}}' | grep -qiE 'restarting|unhealthy|exited' && warn "Mindestens ein Dienst läuft nicht richtig."

echo "== App erreichbar"
CODE=$(curl -s -o /dev/null -w '%{http_code}' "https://$DOMAIN/" || true)
[ "$CODE" = "200" ] && echo "  https://$DOMAIN antwortet (200)" || warn "https://$DOMAIN antwortet mit '$CODE'"

echo "== Speicherplatz"
df -h / | tail -1 | awk '{print "  belegt: "$5" (frei: "$4")"}'
BELEGT=$(df / | tail -1 | awk '{gsub("%","",$5); print $5}')
[ "$BELEGT" -lt 80 ] || warn "Festplatte zu mehr als 80 % voll."

echo "== Letzte Datensicherung"
LETZTE=$(ls -t "$ORDNER"/gemeinsam-stark_*.age 2>/dev/null | head -1)
if [ -z "$LETZTE" ]; then warn "Keine Sicherung gefunden in $ORDNER"
else
  ALTER=$(( ( $(date +%s) - $(stat -c %Y "$LETZTE") ) / 3600 ))
  echo "  $(basename "$LETZTE") – vor $ALTER Stunden"
  [ "$ALTER" -le 30 ] || warn "Letzte Sicherung ist älter als 30 Stunden."
fi

echo "== Zeitsteuerung (Ankündigungen, Löschfristen)"
FEHLER=$(docker exec supabase-db psql -U postgres -tAc "select count(*) from cron.job_run_details where status <> 'succeeded' and start_time > now() - interval '1 day'" 2>/dev/null || echo "?")
[ "$FEHLER" = "0" ] && echo "  ohne Fehler (24 h)" || warn "Fehler bei der Zeitsteuerung in den letzten 24 h: $FEHLER"
LOESCH=$(docker exec supabase-db psql -U postgres -tAc "select count(*) from public.security_events where kind = 'aufraeumen_fehlgeschlagen' and created_at > now() - interval '7 days'" 2>/dev/null || echo "?")
[ "$LOESCH" = "0" ] || warn "Anmeldeprotokolle konnten nicht nach 7 Tagen gelöscht werden (Fälle: $LOESCH)."

echo "== Offene Sicherheitsfälle"
docker exec supabase-db psql -U postgres -tAc "select '  offene Fälle: ' || count(*) from public.moderation_cases where status in ('open','in_progress')" 2>/dev/null

[ -f /var/run/reboot-required ] && warn "Neustart nach Sicherheitsupdate ausstehend (passiert automatisch um 04:30)."
echo; [ $PROBLEM = 0 ] && echo "Alles in Ordnung." || echo "Bitte die markierten Punkte prüfen (Anleitung: docs/11-eigener-server.md)."
exit $PROBLEM
