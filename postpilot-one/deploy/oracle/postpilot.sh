#!/usr/bin/env bash
# PostPilot One – Einrichtung und Pflege auf einem Ubuntu-Server (z. B. Oracle Cloud Always Free).
# Aufruf: sudo bash postpilot.sh <befehl>
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
APP_DIR="$(cd "$SCRIPT_DIR/../.." && pwd)"     # .../postpilot-one
REPO_DIR="$(cd "$APP_DIR/.." && pwd)"
ENV_FILE="$APP_DIR/.env"
BACKUP_DIR="/var/backups/postpilot"
COMPOSE=(docker compose --project-directory "$APP_DIR" -f "$APP_DIR/docker-compose.yml" -f "$SCRIPT_DIR/docker-compose.oracle.yml")

# Hinweistexte: als root (z. B. netcup) ohne sudo, sonst mit sudo
if [ -n "${SUDO_USER:-}" ]; then RUN="sudo bash"; else RUN=" bash"; fi
info()  { printf '\n\033[1;36m==> %s\033[0m\n' "$*"; }
fehler(){ printf '\n\033[1;31mFehler: %s\033[0m\n' "$*" >&2; exit 1; }
need_root() { [ "$(id -u)" -eq 0 ] || fehler "Bitte als root oder mit sudo starten: sudo bash $0 $*"; }
env_get() { grep -E "^$1=" "$ENV_FILE" | tail -n1 | cut -d= -f2-; }
env_set() {
  if grep -qE "^$1=" "$ENV_FILE"; then sed -i "s|^$1=.*|$1=$2|" "$ENV_FILE"; else echo "$1=$2" >> "$ENV_FILE"; fi
}

firewall_oeffnen() {
  # Oracle-Ubuntu-Abbilder blockieren per iptables alles außer SSH. Ports 80/443 freigeben.
  local n
  n="$(iptables -L INPUT --line-numbers -n 2>/dev/null | awk '$2=="REJECT"{print $1; exit}')"
  [ -n "$n" ] || return 0
  local proto port
  for spec in "tcp 80" "tcp 443" "udp 443"; do
    read -r proto port <<<"$spec"
    iptables -C INPUT -p "$proto" --dport "$port" -j ACCEPT 2>/dev/null || iptables -I INPUT "$n" -p "$proto" --dport "$port" -j ACCEPT
  done
  # Speichern, bevor Docker eigene Regeln anlegt (sonst würden Docker-Regeln mitgespeichert).
  if command -v netfilter-persistent >/dev/null; then netfilter-persistent save >/dev/null; fi
}

swap_einrichten() {
  # Kleine Server (z. B. 2 GB RAM): Auslagerungsdatei, damit der Bau der App nicht abbricht.
  local mem_mb; mem_mb=$(awk '/MemTotal/{print int($2/1024)}' /proc/meminfo)
  if [ "$mem_mb" -lt 3800 ] && ! swapon --show | grep -q .; then
    info "Wenig Arbeitsspeicher (${mem_mb} MB): 4 GB Auslagerungsdatei anlegen"
    fallocate -l 4G /swapfile || dd if=/dev/zero of=/swapfile bs=1M count=4096
    chmod 600 /swapfile && mkswap /swapfile >/dev/null && swapon /swapfile
    grep -q '^/swapfile' /etc/fstab || echo '/swapfile none swap sw 0 0' >> /etc/fstab
  fi
}

oeffentliche_ip() { curl -4fsS https://api.ipify.org || fehler "Öffentliche IP-Adresse nicht ermittelbar."; }

cmd_installieren() {
  need_root installieren
  local domain="${1:-}"
  info "Systempakete"
  apt-get update -y
  DEBIAN_FRONTEND=noninteractive apt-get install -y git curl ca-certificates openssl cron
  swap_einrichten
  if ! command -v docker >/dev/null; then
    info "Firewall: Ports 80 und 443 öffnen"
    firewall_oeffnen
    info "Docker installieren (offizielles Installationsskript)"
    curl -fsSL https://get.docker.com | sh
  fi

  if [ ! -f "$ENV_FILE" ]; then
    if [ -z "$domain" ]; then
      local ip; ip="$(oeffentliche_ip)"
      domain="${ip//./-}.sslip.io"
    fi
    info "Konfiguration mit neuen Zufallsschlüsseln anlegen ($ENV_FILE)"
    umask 077
    cat > "$ENV_FILE" <<CFG
# Automatisch erzeugt von postpilot.sh – NICHT weitergeben, NICHT in Git einchecken.
DOMAIN=$domain
APP_URL=https://$domain
TOKEN_ENCRYPTION_KEY=$(openssl rand -base64 32)
CRON_SECRET=$(openssl rand -hex 32)
POSTGRES_PASSWORD=$(openssl rand -hex 24)
ALLOW_REGISTRATION=true
PLAN_LIMITS_ENFORCED=false
MAX_UPLOAD_MB=1024
AI_PROVIDER=none
CFG
    chmod 600 "$ENV_FILE"
  else
    info "Vorhandene Konfiguration wird weiterverwendet"
  fi

  info "App bauen und starten (dauert beim ersten Mal 5–15 Minuten)"
  "${COMPOSE[@]}" up -d --build

  info "Zeitplaner und tägliche Sicherung einrichten"
  cat > /etc/cron.d/postpilot <<CRON
SHELL=/bin/bash
* * * * * root bash $SCRIPT_DIR/postpilot.sh zeitplaner >/dev/null 2>&1
15 3 * * * root bash $SCRIPT_DIR/postpilot.sh sicherung >/dev/null 2>&1
CRON
  chmod 644 /etc/cron.d/postpilot

  warte_auf_app
  cat <<TXT

==========================================================================
 PostPilot One läuft:  https://$(env_get DOMAIN)

 1. Adresse auf dem Handy öffnen, Konto registrieren.
 2. Danach Registrierung für Fremde sperren:
      $RUN $SCRIPT_DIR/postpilot.sh registrierung-aus
 3. WICHTIG: Inhalt der Datei $ENV_FILE sicher aufbewahren
    (Passwortmanager). Anzeigen mit:  ${RUN% bash} cat $ENV_FILE
==========================================================================
TXT
}

warte_auf_app() {
  for _ in $(seq 1 60); do
    if curl -fsS http://127.0.0.1:3000/api/health >/dev/null 2>&1; then echo "App antwortet."; return 0; fi
    sleep 5
  done
  echo "Die App antwortet noch nicht. Protokoll ansehen mit: $RUN $0 protokoll"
}

cmd_aktualisieren() {
  need_root aktualisieren
  cmd_sicherung
  info "Neuen Stand holen"
  git -C "$REPO_DIR" -c safe.directory="$REPO_DIR" pull --ff-only
  "${COMPOSE[@]}" up -d --build
  warte_auf_app
}

cmd_registrierung() {
  need_root registrierung
  env_set ALLOW_REGISTRATION "$1"
  "${COMPOSE[@]}" up -d app
  echo "Registrierung neuer Konten: $1"
}

cmd_domain() {
  need_root domain
  [ -n "${1:-}" ] || fehler "Bitte Adresse angeben, z. B.: $RUN $0 domain meinname.duckdns.org"
  env_set DOMAIN "$1"; env_set APP_URL "https://$1"
  "${COMPOSE[@]}" up -d
  echo "Neue Adresse: https://$1 (Zertifikat wird beim ersten Aufruf geholt)"
}

cmd_zeitplaner() {
  local secret; secret="$(env_get CRON_SECRET)"
  curl -fsS -m 300 -X POST -H "Authorization: Bearer $secret" http://127.0.0.1:3000/api/cron/publish
}

cmd_sicherung() {
  need_root sicherung
  mkdir -p "$BACKUP_DIR"; chmod 750 "$BACKUP_DIR"
  [ -n "${SUDO_USER:-}" ] && chgrp "$SUDO_USER" "$BACKUP_DIR" || true
  local f="$BACKUP_DIR/datenbank-$(date +%F-%H%M).sql.gz"
  "${COMPOSE[@]}" exec -T db pg_dump -U postpilot postpilot | gzip > "$f"
  chmod 640 "$f"; [ -n "${SUDO_USER:-}" ] && chgrp "$SUDO_USER" "$f" || true
  find "$BACKUP_DIR" -name 'datenbank-*.sql.gz' -mtime +14 -delete
  echo "Sicherung: $f"
}

cmd_status() {
  "${COMPOSE[@]}" ps
  curl -fsS http://127.0.0.1:3000/api/health && echo || echo "App antwortet nicht."
  df -h / | tail -1
}

case "${1:-hilfe}" in
  installieren)        shift; cmd_installieren "${1:-}" ;;
  aktualisieren)       cmd_aktualisieren ;;
  registrierung-aus)   cmd_registrierung false ;;
  registrierung-an)    cmd_registrierung true ;;
  domain)              shift; cmd_domain "${1:-}" ;;
  zeitplaner)          cmd_zeitplaner ;;
  sicherung)           cmd_sicherung ;;
  status)              cmd_status ;;
  protokoll)           "${COMPOSE[@]}" logs --tail 200 app caddy ;;
  neustart)            need_root neustart; "${COMPOSE[@]}" restart ;;
  *) cat <<TXT
PostPilot One – Serverbefehle (mit sudo ausführen):
  installieren [domain]   Erstinstallation (ohne Domain: kostenlose Adresse <ip>.sslip.io)
  aktualisieren           Sicherung, neuen Stand holen, neu bauen
  registrierung-aus|-an   Registrierung neuer Konten sperren/erlauben
  domain <adresse>        andere Adresse verwenden (z. B. eigene Domain)
  sicherung               Datenbank sichern nach $BACKUP_DIR
  status | protokoll | neustart
TXT
  ;;
esac
