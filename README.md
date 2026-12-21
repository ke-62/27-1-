# 창의나눔튜터링 운영 및 학습 지원 플랫폼

세종대학교 창의나눔튜터링의 회차, 출석, 현장 촬영 증빙, 과제를 활동하는 순간 데이터로 기록하고, 이를 센터 양식의 주간보고서와 결과보고서로 자동 변환하며, 튜터링 과제의 제출과 채점(C언어 과제는 격리 환경 자동채점)을 지원하는 서비스입니다.

2027-1학기 세종창의학기제 과제로 개발합니다.

## 레포 구성

| 경로 | 내용 |
| --- | --- |
| `frontend/` | React, TypeScript 기반 PWA (모바일 우선, 튜터용 PC 화면 포함) |
| `backend/` | Spring Boot API 서버, 격리 채점 워커 (추가 예정) |
| `deploy/` | API 서버와 채점 서버 분리 구성, Nginx와 Let's Encrypt HTTPS, dev/prod 분리, 배포와 롤백, 백업과 복구, 모니터링 |
| `loadtest/` | k6 동시 제출 부하 테스트 |
| `docs/` | 화면 흐름도, 클라이언트 형태 결정, API 계약, 사용자 테스트 시나리오 |

## 프론트엔드 빠른 시작

```bash
cd frontend
npm install
npm run dev:mock      # 백엔드 없이 목 서버로 실행 → http://localhost:5173
```

목 서버 계정: 튜터 `tutor` / 튜티 `tutee1`, `tutee2`, 비밀번호 모두 `password`

백엔드와 붙여 실행할 때는 `npm run dev` (기본 `http://localhost:8080` 으로 `/api` 프록시, `.env.development` 의 `VITE_DEV_API_PROXY` 로 변경).

| 명령 | 설명 |
| --- | --- |
| `npm run dev` / `dev:mock` | 개발 서버 (실제 API / 목 서버) |
| `npm run build` | 타입 검사 후 운영 빌드(PWA 서비스 워커 포함) |
| `npm test` / `test:coverage` | Vitest, React Testing Library |
| `npm run lint` / `typecheck` | ESLint, TypeScript |

## 주요 기능 (프론트엔드)

- 인증과 팀: 포털 1회 재학생 인증 후 서비스 계정 가입, 팀 개설(프로그램 종류, 목표 구간), 초대코드 참여와 승인, 팀 단위 역할(튜터, 튜티), 목표 구간 변경 이력
- 회차 기록: 회차 시작, 종료로 활동 시간 계산, 90분 미만 경고, 진행 중에만 유효한 출석 코드, 건물과 상세 장소 입력, 장소 즐겨찾기, 진행 중이나 종료 후 장소 변경
- 현장 촬영 증빙: 서비스 안 카메라로만 촬영(갤러리, 파일 업로드 경로 없음), 노트북 웹캠과 휴대폰 카메라 모두 지원, 단체사진과 학습 내용 사진 구분, 온라인 회차 화상회의 화면 캡처(`getDisplayMedia`), 서버 시각 워터마크
- 보고서: 회차 종료 후 주간보고서 초안(자동 항목 + 튜터 입력 항목), 두 사진이 모두 있어야 완료, 신입생SW역량 튜티별 활동평가(과제 점수, 코멘트, 자동채점 결과로 자동 작성 후 튜터가 수정), 결과보고서 자동 집계 미리보기, 양식 파일 내려받기
- 과제: 회차 연결 과제 출제, 손풀이 사진과 PDF 제출, 튜터 채점과 코멘트, C언어 과제 Monaco Editor 제출, 테스트케이스별 결과(정답, 오답, 컴파일 오류, 런타임 오류, 시간 초과) 표시
- 이수 현황: 구간 기준 대비 진행률, 이수 조건 체크리스트, 미제출과 기준 미달 알림, 과제 제출률과 점수 추이 그래프

## 기술 스택

React 18, TypeScript, Vite, React Router, TanStack Query, react-hook-form, zod, Tailwind CSS, Monaco Editor, Recharts, vite-plugin-pwa, MSW(목 서버), Vitest, React Testing Library

## 협업

브랜치 전략과 커밋 규칙은 [CONTRIBUTING.md](CONTRIBUTING.md), 배포는 [deploy/README.md](deploy/README.md) 를 참고하세요.
