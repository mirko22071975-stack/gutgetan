#!/bin/sh
# Gemeinsam Stark – einmalige Grundabsicherung eines FRISCHEN Servers (Ubuntu 24.04 LTS).
# Aufruf als root:  sh server-vorbereiten.sh
#
# Was passiert:
#  - Systemupdates; automatische Sicherheitsupdates (mit Neustart nachts um 04:30, falls nötig)
#  - Firewall: nur SSH (22), HTTP (80) und HTTPS (443) erreichbar
#  - fail2ban: sperrt IP-Adressen nach wiederholten falschen SSH-Anmeldungen
#  - SSH: Anmeldung nur noch mit Schlüssel (nur wenn bereits ein Schlüssel hinterlegt ist – sonst Warnung)
#  - Docker (offizielle Paketquelle) sowie git, openssl, python3, age, rsync
#
# Hinweis: In der Testumgebung wurde dieses Skript NICHT ausgeführt (dort gibt es weder systemd noch
# eine Firewall). Es verwendet nur Standardbefehle von Ubuntu und Docker. Bitte beim ersten Mal
# Schritt für Schritt beobachten und eine zweite SSH-Sitzung offen lassen, bis alles geprüft ist.
set -eu
[ "$(id -u)" = "0" ] || { echo "Bitte als root ausführen."; exit 1; }
. /etc/os-release
[ "$ID" = "ubuntu" ] || echo "Warnung: getestet ist nur Ubuntu 24.04 (gefunden: $PRETTY_NAME)."

export DEBIAN_FRONTEND=noninteractive
apt-get update -q
apt-get upgrade -y -q
apt-get install -y -q ca-certificates curl git openssl python3 age rsync unattended-upgrades ufw fail2ban cron nano
systemctl enable --now cron  # für die tägliche Datensicherung (fehlt in Minimal-Images)

# Auslagerungsspeicher (Swap) für kleine Server: schützt vor Abstürzen, wenn der Arbeitsspeicher knapp wird
RAM_MB=$(awk '/MemTotal/ {print int($2/1024)}' /proc/meminfo)
if [ "$RAM_MB" -lt 6000 ] && ! swapon --show | grep -q .; then
  echo "Arbeitsspeicher: $RAM_MB MB – richte 4 GB Auslagerungsspeicher ein."
  fallocate -l 4G /swapfile && chmod 600 /swapfile && mkswap /swapfile >/dev/null && swapon /swapfile
  grep -q '^/swapfile ' /etc/fstab || echo '/swapfile none swap sw 0 0' >> /etc/fstab
  echo 'vm.swappiness=10' > /etc/sysctl.d/60-gemeinsam-stark.conf && sysctl -q -p /etc/sysctl.d/60-gemeinsam-stark.conf
fi

# Automatische Sicherheitsupdates
cat > /etc/apt/apt.conf.d/20auto-upgrades <<'X'
APT::Periodic::Update-Package-Lists "1";
APT::Periodic::Unattended-Upgrade "1";
X
cat > /etc/apt/apt.conf.d/52gemeinsam-stark <<'X'
Unattended-Upgrade::Automatic-Reboot "true";
Unattended-Upgrade::Automatic-Reboot-Time "04:30";
X

# Docker aus der offiziellen Paketquelle (https://docs.docker.com/engine/install/ubuntu/)
if ! command -v docker >/dev/null; then
  install -m 0755 -d /etc/apt/keyrings
  curl -fsSL https://download.docker.com/linux/ubuntu/gpg -o /etc/apt/keyrings/docker.asc
  chmod a+r /etc/apt/keyrings/docker.asc
  echo "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.asc] https://download.docker.com/linux/ubuntu ${UBUNTU_CODENAME:-$VERSION_CODENAME} stable" > /etc/apt/sources.list.d/docker.list
  apt-get update -q
  apt-get install -y -q docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin
fi
systemctl enable --now docker

# Docker-Protokolle begrenzen (sonst kann die Festplatte volllaufen)
if [ ! -f /etc/docker/daemon.json ]; then
  printf '{\n  "log-driver": "json-file",\n  "log-opts": { "max-size": "20m", "max-file": "5" }\n}\n' > /etc/docker/daemon.json
  systemctl restart docker
fi

# Firewall. Wichtig: Docker öffnet freigegebene Ports an der Firewall vorbei. Deshalb gibt
# die Gemeinsam-Stark-Einrichtung ausschließlich 80/443 frei (Verwaltung nur über 127.0.0.1).
ufw default deny incoming
ufw default allow outgoing
ufw allow OpenSSH
ufw allow 80/tcp
ufw allow 443/tcp
ufw allow 443/udp
ufw --force enable

systemctl enable --now fail2ban

# SSH nur mit Schlüssel – aber nur, wenn ein Schlüssel hinterlegt ist (sonst sperrt man sich aus)
if [ -s /root/.ssh/authorized_keys ] || ls /home/*/.ssh/authorized_keys >/dev/null 2>&1; then
  cat > /etc/ssh/sshd_config.d/50-gemeinsam-stark.conf <<'X'
PasswordAuthentication no
KbdInteractiveAuthentication no
PermitRootLogin prohibit-password
X
  systemctl reload ssh || systemctl reload sshd
  echo "SSH: Anmeldung nur noch mit Schlüssel."
else
  echo "WARNUNG: Kein SSH-Schlüssel hinterlegt – Passwort-Anmeldung bleibt vorerst an. Siehe docs/11-eigener-server.md."
fi

echo
echo "Server vorbereitet. Nächster Schritt: einstellungen.env ausfüllen und 'sh installieren.sh' ausführen."
