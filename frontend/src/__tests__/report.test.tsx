import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { renderApp, TUTOR, TUTEE } from '@/test/utils';
import { getDb } from '@/mocks/db';

describe('주간보고서', () => {
  it('자동 항목을 채워 보여주고, 증빙사진이 없으면 완료할 수 없다', async () => {
    renderApp('/teams/1/sessions/4/report', { userId: TUTOR });
    expect(await screen.findByRole('heading', { name: '4회차 주간보고서' })).toBeInTheDocument();
    const dl = screen.getByText('참석자').closest('dl')!;
    expect(dl).toHaveTextContent('작성자김튜터');
    expect(dl).toHaveTextContent('참석자김튜터, 박튜티');
    expect(dl).toHaveTextContent('결석자최튜티');
    expect(screen.getByRole('button', { name: '작성 완료' })).toBeDisabled();
  });

  it('필수 항목을 검증하고, 사진이 모두 있으면 제출된다', async () => {
    const s = getDb().sessions.find((x) => x.id === 4)!;
    s.evidences = [
      { id: 900, kind: 'GROUP', source: 'CAMERA', imageUrl: 'data:,', capturedAt: s.startedAt },
      { id: 901, kind: 'CONTENT', source: 'CAMERA', imageUrl: 'data:,', capturedAt: s.startedAt },
    ];
    const user = userEvent.setup();
    renderApp('/teams/1/sessions/4/report', { userId: TUTOR });
    await user.click(await screen.findByRole('button', { name: '작성 완료' }));
    expect(await screen.findByText('주제를 입력해 주세요.')).toBeInTheDocument();

    await user.type(screen.getByLabelText('학습 방식'), '문제 풀이');
    await user.type(screen.getByLabelText('주제'), '함수와 재귀');
    await user.type(screen.getByLabelText('내용'), '재귀 함수로 팩토리얼과 피보나치를 구현했다.');
    await user.type(screen.getByLabelText('주요 성과'), '재귀 호출 흐름을 이해했다.');
    await user.click(screen.getByRole('button', { name: /온라인 동시 참여 진행/ }));
    await user.click(screen.getByRole('button', { name: '작성 완료' }));
    expect(await screen.findByText('제출 완료')).toBeInTheDocument();
    const preview = screen.getByRole('article', { name: '주간보고서 미리보기' });
    expect(preview).toHaveTextContent('함수와 재귀');
    expect(preview).toHaveTextContent('차수4차');
    expect(preview).toHaveTextContent('개선점 및 건의온라인 동시 참여 진행');
  });

  it('신입생SW역량 활동평가는 튜터가 과제에 남긴 점수와 코멘트로 채워지고, 튜터가 다듬을 수 있다', async () => {
    const db = getDb();
    db.weekly.find((w) => w.sessionId === 2)!.status = 'DRAFT';
    db.submissions = db.submissions.filter((x) => x.userId !== 3);
    const user = userEvent.setup();
    renderApp('/teams/1/sessions/2/report', { userId: TUTOR });
    const first = await screen.findByLabelText('박튜티 활동평가');
    expect(first).toHaveValue('반복문 손풀이: 9/10점. 풀이 과정이 깔끔합니다.');
    expect(screen.getByLabelText('최튜티 활동평가')).toHaveValue('반복문 손풀이: 미제출');

    await user.clear(first);
    await user.type(first, '반복문 손풀이 9점, 풀이 과정을 깔끔하게 정리함.');
    await user.click(screen.getByRole('button', { name: '임시 저장' }));
    await waitFor(() =>
      expect(getDb().evaluations).toContainEqual({ sessionId: 2, userId: TUTEE, text: '반복문 손풀이 9점, 풀이 과정을 깔끔하게 정리함.' }),
    );
    expect(await screen.findByText('수정함')).toBeInTheDocument();
  });

  it('결과보고서는 차시별 표와 튜티별 결석을 집계한다', async () => {
    renderApp('/teams/1/result-report', { userId: TUTOR });
    expect(await screen.findByText('4차시 / 6시간 20분')).toBeInTheDocument();
    expect(screen.getByText('주간보고서 미작성')).toBeInTheDocument();
    const rows = screen.getAllByRole('row');
    expect(rows.some((r) => /최튜티\s*1회/.test(r.textContent ?? ''))).toBe(true);
  });
});
