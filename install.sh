#!/bin/bash
set -euo pipefail
test "$EUID" = 0 || { echo "sudo bash install.sh config.json"; exit 1; }
conf=$(realpath "$1")
cd "$(dirname "$0")"
id pi >/dev/null
test -d /var/www/html && test -d /run/readsb || { echo "Webroot oder readsb fehlt"; exit 1; }
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
cp "$conf" "$tmp/config.json"
python3 build.py "$tmp/config.json" "$tmp/index.html"
python3 -c 'import sqlite3,zoneinfo'
web=/var/www/html/radar2
if [[ -e "$web" && ! -f /opt/radar2/config.json ]]; then echo "Ziel bereits belegt"; exit 1; fi
if [[ -f /opt/radar2/config.json ]]; then
 backup=$(mktemp -d /var/backups/radar2-XXXXXXXX)
 cp -a /opt/radar2 "$backup/"
 for f in "$web/index.html" /etc/systemd/system/radar2*.service; do
   if [[ -f "$f" ]]; then cp -p "$f" "$backup/"; fi
 done
 echo "Sicherung $backup"
fi
install -d /opt/radar2
install -d -o pi -g "$(id -gn pi)" -m 0755 "$web"
install -d -o pi -g "$(id -gn pi)" -m 0700 /var/lib/radar2
install -m 0644 monitor.py tracks.py /opt/radar2/
install -m 0644 "$tmp/config.json" /opt/radar2/config.json
install -m 0644 "$tmp/index.html" "$web/"
for name in aircraft stats status receiver; do
 ln -sfn "/run/readsb/$name.json" "$web/$name.json"
done
install -m 0644 radar2.service radar2-tracks.service /etc/systemd/system/
systemctl daemon-reload
systemctl enable radar2.service radar2-tracks.service
systemctl restart radar2.service radar2-tracks.service
for step in {1..50}; do
 if [[ "$web/tracks/index.json" -nt "$web/index.html" && "$web/history.json" -nt "$web/index.html" ]] && systemctl is-active --quiet radar2.service && systemctl is-active --quiet radar2-tracks.service;then
 echo "RadarDuo 2.1.1 bereit unter /radar2/index.html"; exit 0
 fi
 sleep 1
done
journalctl -u radar2 -n 25 --no-pager
exit 1
