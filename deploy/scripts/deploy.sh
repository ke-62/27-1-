#!/usr/bin/env bash
# 지정한 이미지 태그로 API 서버를 배포하고, 상태 확인에 실패하면 직전 태그로 자동으로 되돌린다.
#   ./deploy.sh dev  <프론트엔드 태그> [백엔드 태그]     # CD: main 병합 시 커밋 SHA 태그
#   ./deploy.sh prod v1.2.0 [v1.2.0]                    # CD: 버전 태그 푸시 시
# 배포한 태그는 api/.deploy-history-<env> 에 한 줄씩 남는다(rollback.sh 가 읽는다).
set -euo pipefail
ENV_NAME=${1:?사용법: deploy.sh <dev|prod> <frontend-tag> [backend-tag]}
FRONTEND_TAG=${2:?프론트엔드 이미지 태그를 지정하세요}
cd "$(dirname "$0")/../api"
set -a; . "env/${ENV_NAME}.env"; set +a
BACKEND_TAG=${3:-${BACKEND_TAG}}
HISTORY=".deploy-history-${ENV_NAME}"
COMPOSE=(docker compose --env-file "env/${ENV_NAME}.env" -p "tutoring-${ENV_NAME}")

up() {
  FRONTEND_TAG=$1 BACKEND_TAG=$2 "${COMPOSE[@]}" pull frontend backend
  FRONTEND_TAG=$1 BACKEND_TAG=$2 "${COMPOSE[@]}" up -d --remove-orphans
}

healthy() {
  for _ in $(seq 1 30); do
    if curl -fsS -o /dev/null "https://${DOMAIN}/" && curl -fsS -o /dev/null "https://${DOMAIN}/api/programs"; then
      return 0
    fi
    sleep 5
  done
  return 1
}

PREVIOUS=$(tail -n 1 "$HISTORY" 2>/dev/null || true)
echo "[$ENV_NAME] 배포: frontend=$FRONTEND_TAG backend=$BACKEND_TAG (직전: ${PREVIOUS:-없음})"
up "$FRONTEND_TAG" "$BACKEND_TAG"

if healthy; then
  echo "$FRONTEND_TAG $BACKEND_TAG $(date -u +%FT%TZ)" >> "$HISTORY"
  echo "[$ENV_NAME] 배포 완료"
  docker image prune -f >/dev/null
else
  echo "[$ENV_NAME] 상태 확인 실패" >&2
  if [ -n "$PREVIOUS" ]; then
    read -r PREV_FE PREV_BE _ <<< "$PREVIOUS"
    echo "[$ENV_NAME] 직전 버전으로 되돌림: frontend=$PREV_FE backend=$PREV_BE" >&2
    up "$PREV_FE" "$PREV_BE"
  fi
  exit 1
fi
