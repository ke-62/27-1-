import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { renderApp, TUTOR, TUTEE } from '@/test/utils';
import { getDb } from '@/mocks/db';

describe('주간보고서', () => {
  it('자동 항목을 채워 보여주고, 증빙사진이 없으면 완료할 수 없다', async () => {
    renderApp('/teams/1/sessions/4/report', { userId: TUTOR });
    expect(await screen.findByRole('heading', { name: '4회차 주간보고서' })).toBeInTheDocument();
    const dl = screen.getByText('참석자').closest('dl')!;
    expect(dl).toHaveTextContent('참석자박튜티');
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
    await user.click(screen.getByRole('button', { name: '작성 완료' }));
    expect(await screen.findByText('제출 완료')).toBeInTheDocument();
    expect(screen.getByRole('article', { name: '주간보고서 미리보기' })).toHaveTextContent('함수와 재귀');
  });

  it('신입생SW역량 팀의 튜티는 활동평가를 입력한다', async () => {
    const user = userEvent.setup();
    renderApp('/teams/1/sessions/1/evaluation', { userId: TUTEE });
    const submit = await screen.findByRole('button', { name: '제출' });
    expect(submit).toBeDisabled();
    await user.click(screen.getByRole('radio', { name: /4\s*이해했다/ }));
    await user.click(submit);
    expect(await screen.findByRole('heading', { name: '1회차' })).toBeInTheDocument();
    expect(getDb().evaluations[0]).toMatchObject({ sessionId: 1, userId: TUTEE, understanding: 4 });
  });

  it('결과보고서는 차시별 표와 튜티별 결석을 집계한다', async () => {
    renderApp('/teams/1/result-report', { userId: TUTOR });
    expect(await screen.findByText('4차시 / 6시간 20분')).toBeInTheDocument();
    expect(screen.getByText('주간보고서 미작성')).toBeInTheDocument();
    const rows = screen.getAllByRole('row');
    expect(rows.some((r) => /최튜티\s*1회/.test(r.textContent ?? ''))).toBe(true);
  });
});
