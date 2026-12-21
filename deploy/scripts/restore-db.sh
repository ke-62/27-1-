#!/usr/bin/env bash
# 백업 파일로 복구한다. 기본은 별도 리허설용 DB(<db>_restore_check)에 복구해 운영 데이터를 건드리지 않는다.
#   ./restore-db.sh prod /var/backups/tutoring/prod/tutoring_prod-20270520-043000.sql.gz          # 복구 리허설
#   ./restore-db.sh prod <파일> --to-live                                                         # 실제 복구(서비스 중단 후)
set -euo pipefail
ENV_NAME=${1:?사용법: restore-db.sh <dev|prod> <backup.sql.gz> [--to-live]}
FILE=${2:?백업 파일 경로를 지정하세요}
MODE=${3:-}
cd "$(dirname "$0")/../api"
set -a; . "env/${ENV_NAME}.env"; set +a
COMPOSE=(docker compose --env-file "env/${ENV_NAME}.env" -p "tutoring-${ENV_NAME}")

if [ "$MODE" = "--to-live" ]; then
  TARGET=$MYSQL_DATABASE
  read -r -p "운영 DB ${TARGET} 를 ${FILE} 로 덮어씁니다. 계속하려면 ${TARGET} 를 입력하세요: " ANSWER
  [ "$ANSWER" = "$TARGET" ] || { echo "취소했습니다."; exit 1; }
  "${COMPOSE[@]}" stop backend
else
  TARGET="${MYSQL_DATABASE}_restore_check"
fi

START=$(date +%s)
"${COMPOSE[@]}" exec -T -e TARGET="$TARGET" mysql sh -c \
  'mysql -uroot -p"$MYSQL_ROOT_PASSWORD" -e "DROP DATABASE IF EXISTS \`$TARGET\`; CREATE DATABASE \`$TARGET\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;"'
gzip -dc "$FILE" | "${COMPOSE[@]}" exec -T -e TARGET="$TARGET" mysql sh -c 'mysql -uroot -p"$MYSQL_ROOT_PASSWORD" "$TARGET"'
echo "복구 완료: ${TARGET} ($(( $(date +%s) - START ))초)"

# 리허설 확인용: 테이블별 행 수
"${COMPOSE[@]}" exec -T -e TARGET="$TARGET" mysql sh -c \
  'mysql -uroot -p"$MYSQL_ROOT_PASSWORD" -N -e "SELECT table_name, table_rows FROM information_schema.tables WHERE table_schema = \"$TARGET\" ORDER BY table_name;"'

if [ "$MODE" = "--to-live" ]; then
  "${COMPOSE[@]}" start backend
else
  echo "리허설 DB 는 확인 후 지우세요: DROP DATABASE \`${TARGET}\`;"
fi
