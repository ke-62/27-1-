#!/usr/bin/env bash
# 최초 1회: 80 포트로 도메인을 확인해 Let's Encrypt 인증서를 받는다. 이후 갱신은 certbot 컨테이너가 한다.
#   ./init-letsencrypt.sh dev
set -euo pipefail
ENV_NAME=${1:?사용법: init-letsencrypt.sh <dev|prod>}
cd "$(dirname "$0")/../api"
set -a; . "env/${ENV_NAME}.env"; set +a
COMPOSE=(docker compose --env-file "env/${ENV_NAME}.env" -p "tutoring-${ENV_NAME}")

"${COMPOSE[@]}" stop nginx 2>/dev/null || true
"${COMPOSE[@]}" run --rm -p 80:80 --entrypoint certbot certbot \
  certonly --standalone --non-interactive --agree-tos \
  -m "${ACME_EMAIL}" -d "${DOMAIN}"
"${COMPOSE[@]}" up -d nginx certbot
echo "인증서 발급 완료: https://${DOMAIN}"
