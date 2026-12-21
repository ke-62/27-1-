# 배포 환경

## 구성

| 서비스 | 역할 |
| --- | --- |
| caddy | HTTPS 종단(Let's Encrypt 자동 발급, 갱신), 프론트엔드로 프록시 |
| frontend | 빌드된 PWA 정적 파일 서빙, `/api` 를 backend 로 프록시 |
| backend | Spring Boot API 서버 (백엔드 레포에서 이미지 빌드) |
| judge-worker | 격리 채점 워커, Redis 큐 소비 (`judge` 프로필) |
| mysql, redis | 데이터베이스, 채점 큐 |

카메라 촬영(`getUserMedia`)과 화면 캡처(`getDisplayMedia`), PWA 설치는 HTTPS 에서만 동작하므로 dev 서버도 도메인을 붙여 HTTPS 로 연다.

## dev, prod 분리

같은 `docker-compose.yml` 을 프로젝트 이름과 env 파일만 바꿔 실행한다. 볼륨과 네트워크가 프로젝트별로 분리된다.

```bash
cd deploy
cp env/dev.env.example env/dev.env     # 값 채우기
cp env/prod.env.example env/prod.env

# dev 서버
docker compose --env-file env/dev.env -p tutoring-dev --profile judge up -d --build

# prod 서버
docker compose --env-file env/prod.env -p tutoring-prod --profile judge up -d
```

한 서버에서 dev 와 prod 를 함께 띄울 때는 dev 쪽 `HTTP_PORT`, `HTTPS_PORT` 를 바꾸거나 서버를 나눈다.

## 환경변수 관리

- 비밀값(`MYSQL_PASSWORD`, `JWT_SECRET` 등)은 `env/*.env` 에만 두고 커밋하지 않는다(`.gitignore` 처리).
- 프론트엔드 빌드 변수는 `frontend/.env.<mode>` 에 있으며 비밀값을 넣지 않는다. 빌드 결과물에 그대로 포함되기 때문이다.
- GitHub Actions 에서 이미지를 올릴 때는 저장소 Secrets 를 쓴다.

## 백엔드 없이 시연

```bash
cd deploy
docker compose -f docker-compose.mock.yml up -d --build
# http://localhost:8081  (tutor / password, tutee1 / password)
```

## 운영 점검 목록

- [ ] `https://<도메인>` 접속, 인증서 확인
- [ ] 휴대폰에서 홈 화면 추가(PWA) 후 실행
- [ ] Android Chrome, iOS Safari 에서 카메라 촬영, 전면/후면 전환
- [ ] PC Chrome 에서 웹캠 촬영, 화면 캡처
- [ ] 25MB 이하 PDF 업로드
- [ ] 채점 워커가 떠 있고 제출이 처리되는지(`docker compose logs judge-worker`)
- [ ] MySQL 볼륨 백업 일정
