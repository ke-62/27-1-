# API 계약 (프론트엔드 기준 초안)

프론트엔드가 호출하는 REST API 목록이다. 타입 정의는 `frontend/src/api/types.ts`, 호출 코드는 `frontend/src/api/endpoints.ts` 가 기준이며, 목 서버(`frontend/src/mocks/handlers.ts`)가 같은 동작을 흉내 낸다. 백엔드 구현과 다르면 이 문서와 타입을 함께 고친다.

- 기본 경로: `/api`
- 인증: `Authorization: Bearer <JWT>`
- 오류 응답: `{ "status": 400, "code": "INVALID_ATTENDANCE_CODE", "message": "사용자에게 보여줄 문장" }`
- 시각은 모두 ISO-8601(UTC) 문자열
- 증빙사진(`imageUrl`)과 제출 파일(`url`)은 오브젝트 스토리지의 유효 시간이 있는 presigned URL 이다. 만료되면 프론트엔드가 해당 API 를 다시 불러 새 URL 을 받는다. 업로드는 워터마크 합성을 위해 지금처럼 API 서버를 거친다.

## 인증

| 메서드 | 경로 | 설명 |
| --- | --- | --- |
| POST | /auth/portal-verify | 포털 학번, 비밀번호로 재학생 1회 확인. 비밀번호는 저장하지 않음. `verificationToken` 반환 |
| POST | /auth/signup | `verificationToken` + 서비스 아이디, 비밀번호로 가입, 토큰 반환 |
| POST | /auth/login | 서비스 계정 로그인, `{ accessToken, refreshToken, user }` |
| POST | /auth/refresh | `{ refreshToken }` 으로 액세스 토큰 재발급, `{ accessToken, refreshToken? }`. 실패하면 401 |
| GET | /users/me | 내 정보 |
| GET | /programs | 프로그램별 이수 기준과 체크리스트(설정 데이터) |

## 팀

| 메서드 | 경로 | 권한 | 설명 |
| --- | --- | --- | --- |
| GET | /teams | 로그인 | 내가 속한 팀(승인 대기 포함), 팀마다 `myRole`, `myStatus` |
| POST | /teams | 로그인 | 팀 개설, 개설자는 튜터. 선택 `centerTeamNumber`(센터 선발 결과 순번) |
| PATCH | /teams/{id}/center-number | 튜터 | `{ centerTeamNumber: number \| null }` 센터 팀 번호 저장 |
| POST | /teams/join | 로그인 | `{ inviteCode }` 로 참여 요청(PENDING) |
| GET | /teams/{teamId} | 멤버 | 팀 상세. `inviteCode` 와 대기 멤버는 튜터에게만 |
| POST | /teams/{teamId}/members/{membershipId}/approve, /reject | 튜터 | 참여 승인, 거절 |
| PATCH | /teams/{teamId}/track | 튜터 | 목표 구간 변경, 이력 기록 |
| POST | /teams/{teamId}/invite-code | 튜터 | 초대코드 재발급 |

## 장소 즐겨찾기

| GET | /places/favorites | | POST | /places/favorites | | DELETE | /places/favorites/{id} |
| --- | --- | --- | --- | --- | --- | --- | --- |

## 회차

| 메서드 | 경로 | 권한 | 설명 |
| --- | --- | --- | --- |
| GET | /teams/{teamId}/sessions | 멤버 | 회차 목록(최신순) |
| POST | /teams/{teamId}/sessions | 튜터 | `{ mode, place }` 로 시작. 진행 중 회차가 있으면 409 |
| GET | /sessions/{id} | 멤버 | 상세. `attendanceCode` 는 튜터에게, 진행 중일 때만 |
| POST | /sessions/{id}/end | 튜터 | 종료, `durationMinutes` 서버 계산 |
| PATCH | /sessions/{id}/place | 튜터 | 진행 중, 종료 후 장소 수정(보고서 제출 전까지) |
| POST | /sessions/{id}/attendance | 튜티 | `{ code }` 출석, 진행 중일 때만 유효 |
| POST | /sessions/{id}/evidences | 튜터 | multipart `kind`(GROUP, CONTENT), `source`(CAMERA, SCREEN), `image`. 서버 시각, 팀명, 회차 워터마크 합성. 같은 kind 는 교체 |
| DELETE | /sessions/{id}/evidences/{evidenceId} | 튜터 | 삭제 |

## 보고서

| 메서드 | 경로 | 권한 | 설명 |
| --- | --- | --- | --- |
| GET | /sessions/{id}/weekly-report | 멤버 | 자동 항목(팀 번호, 팀명, 작성자, 일시, 장소, 작성자를 포함한 참석자, 결석자, 증빙) + 튜터 입력 항목. 신입생SW역량은 `tuteeEvaluations[]`(이 회차 과제의 점수, 코멘트, 자동채점 통과 수 `sources` 와 활동평가 문장 `text`) |
| PUT | /sessions/{id}/weekly-report | 튜터 | 학습 방식, 교재, 주제, 내용, 주요 성과, 개선점 및 건의(`suggestions`)와 다듬은 활동평가 `tuteeEvaluations: [{ userId, text }]` 저장. 자동 초안과 같거나 빈 문장은 초안으로 되돌림 |
| POST | /sessions/{id}/weekly-report/submit | 튜터 | 완료 처리. 단체사진, 학습 내용 사진이 없으면 400 `EVIDENCE_REQUIRED` |
| GET | /sessions/{id}/weekly-report/docx | 멤버 | 센터 양식 파일. 파일명 `팀번호[팀명]N회차.docx`, 칸 매핑은 [report-form-mapping.md](report-form-mapping.md) |
| GET | /teams/{teamId}/result-report | 튜터 | 차시별 표, 기간, 총 차시와 시간, 튜티별 결석, 과제 통계 |
| GET | /teams/{teamId}/result-report/docx | 튜터 | 결과보고서 양식 파일(서명, 자기평가 칸은 비움) |
| GET | /teams/{teamId}/dashboard | 멤버 | 구간 기준 대비 진행률, 체크리스트, 알림 |
| PUT | /teams/{teamId}/checklist/{key} | 튜터 | `{ done }` |

## 과제

| 메서드 | 경로 | 권한 | 설명 |
| --- | --- | --- | --- |
| GET | /teams/{teamId}/assignments | 멤버 | 튜터에게는 `submissionCount`, 튜티에게는 `mySubmission` |
| POST | /teams/{teamId}/assignments | 튜터 | MANUAL 또는 CODE(테스트케이스, 시간, 메모리 제한) |
| GET | /assignments/{id} | 멤버 | 튜티에게는 숨김 테스트케이스 제외 |
| POST | /assignments/{id}/submissions | 튜티 | multipart `files`(이미지, PDF) |
| POST | /assignments/{id}/submissions/code | 튜티 | `{ language: "C", code }` → 202, `verdict: PENDING` |
| GET | /assignments/{id}/submissions/me | 튜티 | 내 제출 기록(최신순) |
| GET | /assignments/{id}/submissions | 튜터 | 튜티별 최신 제출 |
| GET | /submissions/{id} | 튜터, 본인 | 상세. 숨김 케이스는 입출력 없이 결과만 |
| PUT | /submissions/{id}/grade | 튜터 | `{ score, comment }` |

채점 상태 `verdict`: PENDING → JUDGING → ACCEPTED | WRONG_ANSWER | COMPILE_ERROR | RUNTIME_ERROR | TIME_LIMIT_EXCEEDED | MEMORY_LIMIT_EXCEEDED | OUTPUT_LIMIT_EXCEEDED. 프론트엔드는 PENDING, JUDGING 동안 1.5초마다 다시 조회한다.

## 알림

| GET | /notifications | | POST | /notifications/{id}/read |
| --- | --- | --- | --- | --- |
