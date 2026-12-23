#!/bin/bash
# Idempotent recovery: reinstall units from persistent workspace copies if VM
# replacement wiped /etc, enable patrol + 1-min ensure timer, start if inactive.
set -e
DIR=/home/hatch/workspace/night-shift/app/systemd
changed=0
for u in night-shift-patrol.service night-shift-ensure.service night-shift-ensure.timer; do
  if ! cmp -s "$DIR/$u" "/etc/systemd/system/$u" 2>/dev/null; then
    cp "$DIR/$u" "/etc/systemd/system/$u"; changed=1
  fi
done
[ "$changed" = 1 ] && systemctl daemon-reload
systemctl enable night-shift-patrol.service night-shift-ensure.timer >/dev/null 2>&1 || true
systemctl start night-shift-ensure.timer >/dev/null 2>&1 || true
if ! systemctl is-active --quiet night-shift-patrol.service; then
  echo "[ensure] $(date -u +%FT%TZ) patrol inactive, starting via systemd" >> /home/hatch/workspace/night-shift/app/runs/patrol.log
  systemctl start night-shift-patrol.service
fi
systemctl is-active night-shift-patrol.service
