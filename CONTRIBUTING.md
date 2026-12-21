# 협업 규칙

## 브랜치 전략 (GitHub Flow)

- `main` 은 언제나 배포 가능한 상태로 둔다. 직접 푸시하지 않고 Pull Request 로만 합친다.
- 작업 브랜치: `<종류>/<영역>-<내용>` 예) `feat/fe-camera-capture`, `fix/be-attendance-code`
- PR 은 리뷰어 1명 승인과 CI 통과 후 Squash merge 한다.

## 커밋 메시지

```
<종류>(<영역>): <요약>

본문(선택): 왜 바꿨는지
```

| 종류 | 쓰임 |
| --- | --- |
| feat | 기능 추가 |
| fix | 버그 수정 |
| refactor | 동작 변화 없는 구조 개선 |
| test | 테스트 추가, 수정 |
| docs | 문서 |
| chore | 빌드, 설정, 의존성 |

영역: `fe`(프론트엔드), `be`(백엔드), `judge`(채점 워커), `deploy`, `docs`

## 리뷰 기준

- 기능 명세와 API 계약(`docs/api-contract.md`)을 바꿨다면 문서도 같은 PR 에서 고친다.
- 새 화면에는 최소 한 개의 React Testing Library 테스트를 붙인다.
