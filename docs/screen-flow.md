# 화면 흐름도

역할은 팀 단위로 정해지므로, 같은 사용자라도 팀에 따라 튜터 화면과 튜티 화면을 본다.

```mermaid
flowchart TD
  login[로그인] --> teams[내 팀 목록]
  signup[가입: 포털 1회 인증 → 계정 만들기] --> teams
  teams --> create[팀 개설: 프로그램, 목표 구간 → 초대코드]
  teams --> join[초대코드로 참여 요청]
  teams --> team[팀 홈: 이수 현황 대시보드, 체크리스트, 알림]

  team --> members[멤버: 참여 승인]
  team --> sessions[회차 목록]
  sessions --> session[회차 진행: 시작, 출석 코드, 장소, 종료]
  session --> capture[촬영: 단체사진, 학습 내용 사진 / 온라인은 화면 캡처]
  session --> weekly[주간보고서: 자동 항목 + 튜터 입력 + 튜티별 활동평가]
  session --> newAssign[이 회차에 과제 내기]

  team --> assigns[과제 목록]
  assigns --> assign[과제 상세: 손풀이 제출 / 코드 에디터 제출]
  assign --> result[제출 결과: 테스트케이스별 결과, 튜터 채점과 코멘트]
  result -. 점수, 코멘트 .-> weekly

  team --> resultReport[결과보고서: 차시별 표, 결석 집계, 성취도 그래프]
  weekly -. 누적 .-> resultReport
```

| 화면 | 경로 | 튜터 | 튜티 |
| --- | --- | --- | --- |
| 팀 홈 | `/teams/:teamId` | 진행률, 체크리스트, 알림 | 진행률 |
| 회차 진행 | `/teams/:teamId/sessions/:sessionId` | 시작, 종료, 출석 코드, 촬영 | 출석 코드 입력 |
| 주간보고서 | `.../sessions/:sessionId/report` | 작성, 활동평가 수정 | 보기 |
| 과제 상세 | `/teams/:teamId/assignments/:assignmentId` | 제출 현황 | 제출 |
| 결과보고서 | `/teams/:teamId/result-report` | 미리보기, 내려받기 | 보기 |
