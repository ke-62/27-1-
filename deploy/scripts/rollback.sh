#!/usr/bin/env bash
# 배포 기록(api/.deploy-history-<env>)에서 직전 버전을 골라 다시 배포한다.
#   ./rollback.sh prod          # 바로 이전 버전으로
#   ./rollback.sh prod v1.1.0   # 특정 프론트엔드 태그로(백엔드 태그는 기록에서 찾음)
set -euo pipefail
ENV_NAME=${1:?사용법: rollback.sh <dev|prod> [frontend-tag]}
DIR="$(cd "$(dirname "$0")" && pwd)"
HISTORY="$DIR/../api/.deploy-history-${ENV_NAME}"
[ -f "$HISTORY" ] || { echo "배포 기록이 없습니다: $HISTORY" >&2; exit 1; }

if [ -n "${2:-}" ]; then
  LINE=$(grep "^$2 " "$HISTORY" | tail -n 1 || true)
else
  LINE=$(tail -n 2 "$HISTORY" | head -n 1)
  [ "$(wc -l < "$HISTORY")" -ge 2 ] || LINE=""
fi
[ -n "$LINE" ] || { echo "되돌릴 버전을 찾지 못했습니다." >&2; exit 1; }

read -r FE BE _ <<< "$LINE"
echo "[$ENV_NAME] 롤백 대상: frontend=$FE backend=$BE"
exec "$DIR/deploy.sh" "$ENV_NAME" "$FE" "$BE"
