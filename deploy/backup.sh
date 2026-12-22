#!/usr/bin/env bash
# Bazadan zaxira nusxa: ./deploy/backup.sh  (.env dagi DATABASE_URL ishlatiladi)
set -euo pipefail
cd "$(dirname "$0")/.."
set -a; . ./.env; set +a
mkdir -p backups
F="backups/db-$(date +%Y%m%d-%H%M%S).dump"
pg_dump "${DATABASE_URL%%\?*}" -Fc -f "$F"
echo "Tayyor: $F ($(du -h "$F" | cut -f1))"
echo "Qaytarish: pg_restore -d <DATABASE_URL> --clean --if-exists $F"
