#!/usr/bin/env bash
set -euo pipefail

BACKUP_DIR="$(dirname "$0")/dumps"
mkdir -p "$BACKUP_DIR"
TS="$(date -u +%Y%m%dT%H%M%SZ)"
OUT_FILE="${BACKUP_DIR}/schoolos_${TS}.sql.gz"

echo "Creating compressed PostgreSQL backup at ${OUT_FILE}..."
docker exec schoolos-postgres pg_dump -U "${POSTGRES_USER:-schoolos}" "${POSTGRES_DB:-schoolos_db}" | gzip > "$OUT_FILE"
ls -lh "$OUT_FILE"
echo "Backup complete."
