#!/usr/bin/env bash
# 오브젝트 스토리지 버킷 준비(최초 1회). S3 호환 API 를 쓰므로 AWS CLI 에 엔드포인트만 바꿔 넣는다.
#   ./setup-bucket.sh dev
# - 외부 공개 접근 차단: 사진과 파일은 백엔드가 만든 presigned URL 로만 열린다.
# - 수명주기: evidence/, submissions/ 아래 객체는 업로드 180일 뒤 자동 삭제(학기 종료 후 삭제 약속).
#   학기 일정에 맞춰 lifecycle.json 의 Days 를 조정한다.
set -euo pipefail
ENV_NAME=${1:?사용법: setup-bucket.sh <dev|prod>}
DIR="$(cd "$(dirname "$0")" && pwd)"
set -a; . "$DIR/../api/env/${ENV_NAME}.env"; set +a
export AWS_ACCESS_KEY_ID=$STORAGE_ACCESS_KEY AWS_SECRET_ACCESS_KEY=$STORAGE_SECRET_KEY AWS_DEFAULT_REGION=$STORAGE_REGION
S3=(aws s3api --endpoint-url "$STORAGE_ENDPOINT")

"${S3[@]}" head-bucket --bucket "$STORAGE_BUCKET" 2>/dev/null || "${S3[@]}" create-bucket --bucket "$STORAGE_BUCKET"
"${S3[@]}" put-public-access-block --bucket "$STORAGE_BUCKET" \
  --public-access-block-configuration BlockPublicAcls=true,IgnorePublicAcls=true,BlockPublicPolicy=true,RestrictPublicBuckets=true \
  || echo "이 스토리지는 public-access-block 을 지원하지 않습니다. 콘솔에서 버킷을 비공개로 설정하세요."
"${S3[@]}" put-bucket-lifecycle-configuration --bucket "$STORAGE_BUCKET" --lifecycle-configuration "file://$DIR/lifecycle.json"
"${S3[@]}" get-bucket-lifecycle-configuration --bucket "$STORAGE_BUCKET"
