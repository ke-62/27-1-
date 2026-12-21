# 배포와 운영

설계서 1.7 인프라 및 배포 계획에 맞춘 구성이다. 서버는 2대(API 서버, 채점 서버)이며 무료 등급 클라우드 서버를 쓴다.

```
                 HTTPS(443)                         내부망(사설 IP)
사용자 ──▶ [API 서버] nginx ─┬─▶ frontend           ┌────────────────────┐
                              └─▶ backend ─▶ mysql   │ [채점 서버]          │
                                       └──▶ redis ◀──┤ judge-worker        │
                                                     │ 외부 통신 차단(방화벽)│
                                  오브젝트 스토리지   └────────────────────┘
                                  (증빙사진, 제출 파일)
```

| 위치 | 내용 |
| --- | --- |
| `api/docker-compose.yml` | API 서버: nginx(HTTPS), certbot(인증서 갱신), frontend, backend, mysql, redis, prometheus, grafana |
| `api/nginx/` | Let's Encrypt 인증서로 HTTPS 종단, `/api` 는 backend, 나머지는 frontend |
| `judge/` | 채점 서버: 채점 워커와 방화벽 스크립트 |
| `scripts/` | 인증서 최초 발급, 배포, 롤백, DB 백업과 복구 |
| `storage/` | 오브젝트 스토리지 버킷 비공개 설정과 수명주기(자동 삭제) 정책 |
| `monitoring/` | Prometheus 수집 설정, Grafana 데이터소스와 대시보드 |
| `../loadtest/k6/` | 동시 제출 부하 테스트 |
| `docker-compose.mock.yml` | 백엔드 없이 목 서버 모드로 시연 |

## 1. 서버 준비(최초 1회)

1. 클라우드 서버 2대(API, 채점)를 같은 내부망에 만들고 도메인을 API 서버 공인 IP 로 연결한다.
2. 두 서버에 Docker 와 Docker Compose 를 설치하고 레포를 `/opt/tutoring` 에 받는다.
3. API 서버: `api/env/<env>.env.example` 을 `api/env/<env>.env` 로 복사해 값을 채운다. 비밀값은 이 파일에만 두고 커밋하지 않는다.
4. HTTPS 인증서: `scripts/init-letsencrypt.sh dev` (이후 갱신은 certbot 컨테이너가 자동으로 한다)
5. 오브젝트 스토리지: `storage/setup-bucket.sh dev` (비공개, 180일 뒤 증빙사진, 제출 파일 자동 삭제)
6. 채점 서버: `judge/env/judge.env` 를 채우고 `sudo judge/firewall.sh` 후 `docker compose --env-file env/judge.env -p tutoring-judge up -d`
7. 백업 예약: `backup/crontab.example` 을 `crontab -e` 로 등록

클라우드 콘솔의 보안 목록에도 같은 규칙을 넣는다: API 서버는 80, 443, 관리자 SSH 만, 채점 서버는 관리자 SSH 만 들어오게 하고 나가는 통신은 API 서버 6379 로만 허용한다. MySQL 은 포트를 열지 않고, Redis 는 API 서버의 사설 IP 에만 열어 비밀번호를 건다.

## 2. CI/CD

| 시점 | 워크플로 | 하는 일 |
| --- | --- | --- |
| PR | `frontend-ci.yml` | 린트, 타입 검사, 테스트(커버리지), 빌드 |
| main 병합 | `frontend-ci.yml` | 위 검사, GHCR 에 `dev`, `<커밋 SHA>` 태그 이미지, dev 서버 자동 배포 |
| 버전 태그 `v*.*.*` | `release.yml` | 검사, GHCR 에 `<버전>`, `prod` 태그 이미지, prod 서버 배포(production 환경 승인) |

서버 준비가 끝나면 저장소 변수(Variables) `DEV_DEPLOY_ENABLED`, `PROD_DEPLOY_ENABLED` 를 `true` 로 두어 배포 단계를 켠다. 그 전에는 검사와 이미지 업로드까지만 하고 배포는 건너뛴다. 필요한 GitHub Secrets: `DEV_SSH_HOST`, `DEV_SSH_USER`, `DEV_SSH_KEY`, `PROD_SSH_HOST`, `PROD_SSH_USER`, `PROD_SSH_KEY`, `DEPLOY_PATH`(예: `/opt/tutoring`). GHCR 패키지가 비공개면 서버에서 `docker login ghcr.io` 를 한 번 해 둔다(읽기 전용 토큰).

## 3. 배포와 롤백

```bash
deploy/scripts/deploy.sh dev  <커밋 SHA>      # CD 가 실행하는 명령과 같다
deploy/scripts/deploy.sh prod v1.2.0
deploy/scripts/rollback.sh prod              # 직전 버전 이미지로
deploy/scripts/rollback.sh prod v1.1.0       # 특정 버전으로
```

`deploy.sh` 는 새 이미지로 띄운 뒤 `https://<도메인>/` 과 `/api/programs` 가 응답하는지 확인하고, 실패하면 직전 버전으로 자동으로 되돌린다. 배포한 태그는 `api/.deploy-history-<env>` 에 남는다. 데이터베이스 스키마 변경이 들어간 버전은 이미지만 되돌리면 안 되므로, 배포 전에 백업을 먼저 받는다.

## 4. 백업과 복구

- 매일 자동 백업: `scripts/backup-db.sh <env>` (cron, 보관 기간 `BACKUP_KEEP_DAYS`)
- 복구 리허설(학기 중 1회 이상): `scripts/restore-db.sh prod <백업 파일>` 은 `<db>_restore_check` 라는 별도 DB 에 복구하고 테이블별 행 수와 걸린 시간을 보여준다. 결과를 아래 표에 남긴다.
- 실제 복구: `scripts/restore-db.sh prod <백업 파일> --to-live` (백엔드를 멈추고 덮어씀, DB 이름을 다시 입력해야 진행)

| 날짜 | 백업 파일 | 복구 시간 | 행 수 확인 | 확인자 |
| --- | --- | --- | --- | --- |
| | | | | |

## 5. 모니터링

```bash
cd deploy/api && docker compose --env-file env/prod.env -p tutoring-prod --profile monitoring up -d
ssh -L 3000:127.0.0.1:3000 <API 서버>   # 로컬에서 http://localhost:3000
```

Grafana 의 "튜터링 플랫폼 운영" 대시보드에 아래 지표가 나온다. 백엔드는 Actuator 를 관리 포트 8081 로 열고 다음 이름으로 지표를 내보낸다(백엔드와 맞춘 약속).

| 패널 | 지표 | 내보내는 곳 |
| --- | --- | --- |
| API 응답 시간 p95 | `http_server_requests_seconds` (Spring 기본, 히스토그램 켜기) | backend |
| 오류율 | `http_server_requests_seconds_count{status=~"5.."}` | backend |
| 채점 큐 길이 | `judge_queue_size` (게이지) | backend(Redis 큐 길이) |
| 평균 채점 시간 | `judge_duration_seconds` (타이머, 제출부터 결과 저장까지) | backend |

평균 채점 시간 패널의 빨간 선이 성과 목표(30초)다.

## 6. 부하 테스트

dev 서버에 부하 테스트용 튜티 계정과 C 과제를 만들어 두고 실행한다. 운영 서버에는 돌리지 않는다.

```bash
k6 run -e BASE_URL=https://dev.example.com -e ASSIGNMENT_ID=<과제 id> \
       -e LOGIN_IDS=loadtee01,...,loadtee30 -e PASSWORD=<비밀번호> -e VUS=30 \
       loadtest/k6/concurrent-submit.js
```

`judge_wait`(제출부터 채점 완료까지) 평균이 30초를 넘거나 큐가 계속 쌓이면 채점 서버의 `JUDGE_CONCURRENCY` 를 올려 다시 잰다.

| 동시 제출 | JUDGE_CONCURRENCY | judge_wait 평균 | p95 | 최대 큐 길이 |
| --- | --- | --- | --- | --- |
| | | | | |

## 7. 백엔드 없이 시연

```bash
cd deploy
docker compose -f docker-compose.mock.yml up -d --build
# http://localhost:8081  (tutor / password, tutee1 / password)
```

## 8. 운영 점검 목록

- [ ] `https://<도메인>` 접속, 인증서 만료일 확인
- [ ] 휴대폰에서 홈 화면 추가(PWA) 후 실행
- [ ] Android Chrome, iOS Safari 에서 카메라 촬영, 전면/후면 전환
- [ ] PC Chrome 에서 웹캠 촬영, 화면 캡처
- [ ] 증빙사진이 오브젝트 스토리지에 저장되고, 사진 URL 이 만료 후 다시 열리는지
- [ ] 25MB 이하 PDF 제출
- [ ] 채점 서버에서 외부 접속이 막혀 있는지(`curl https://example.com` 실패해야 함)
- [ ] 제출이 채점되는지(`docker compose -p tutoring-judge logs judge-worker`)
- [ ] 전날 백업 파일 생성 여부
- [ ] Grafana 대시보드 지표 수집 여부
- [ ] `rollback.sh` 로 직전 버전 되돌리기 시연
