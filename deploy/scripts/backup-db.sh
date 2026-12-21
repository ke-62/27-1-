#!/usr/bin/env bash
# MySQL 일일 백업. cron 으로 매일 실행한다(deploy/backup/crontab.example).
#   ./backup-db.sh prod
# 결과: $BACKUP_DIR/<env>/<db>-YYYYMMDD-HHMMSS.sql.gz, $BACKUP_KEEP_DAYS 일 지난 파일은 정리
set -euo pipefail
ENV_NAME=${1:?사용법: backup-db.sh <dev|prod>}
cd "$(dirname "$0")/../api"
set -a; . "env/${ENV_NAME}.env"; set +a
OUT_DIR="${BACKUP_DIR:-/var/backups/tutoring}/${ENV_NAME}"
mkdir -p "$OUT_DIR"
FILE="$OUT_DIR/${MYSQL_DATABASE}-$(date +%Y%m%d-%H%M%S).sql.gz"

# 비밀번호를 명령줄에 남기지 않도록 컨테이너 안의 환경변수를 쓴다.
docker compose --env-file "env/${ENV_NAME}.env" -p "tutoring-${ENV_NAME}" exec -T mysql \
  sh -c 'exec mysqldump --single-transaction --routines --triggers -uroot -p"$MYSQL_ROOT_PASSWORD" "$MYSQL_DATABASE"' \
  | gzip > "$FILE.tmp"
mv "$FILE.tmp" "$FILE"

# 빈 파일이면 실패로 본다.
[ "$(gzip -dc "$FILE" | head -c 1 | wc -c)" -eq 1 ] || { echo "백업이 비어 있습니다: $FILE" >&2; exit 1; }
find "$OUT_DIR" -name '*.sql.gz' -mtime +"${BACKUP_KEEP_DAYS:-14}" -delete
echo "백업 완료: $FILE ($(du -h "$FILE" | cut -f1))"
