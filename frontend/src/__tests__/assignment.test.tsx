import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { renderApp, TUTOR, TUTEE } from '@/test/utils';
import { TestResults } from '@/components/TestResults';
import { getDb } from '@/mocks/db';
import type { Submission } from '@/api/types';

// 테스트 환경에서는 Monaco 대신 textarea 로 바꾼다.
vi.mock('@monaco-editor/react', () => ({
  default: ({ value, onChange }: { value: string; onChange: (v: string) => void }) => (
    <textarea aria-label="코드" value={value} onChange={(e) => onChange(e.target.value)} />
  ),
}));

describe('과제', () => {
  it('코드 과제는 공개 테스트케이스가 하나 이상 있어야 출제된다', async () => {
    const user = userEvent.setup();
    renderApp('/teams/1/assignments/new', { userId: TUTOR });
    await user.click(await screen.findByRole('radio', { name: 'C언어 (자동채점)' }));
    await user.type(screen.getByLabelText('제목'), '별 찍기');
    await user.type(screen.getByLabelText('설명'), 'N 줄의 별을 출력');
    await user.click(screen.getByLabelText(/숨김/));
    await user.type(screen.getByLabelText('테스트케이스 1 기대 출력'), '*');
    await user.click(screen.getByRole('button', { name: '출제' }));
    expect(await screen.findByText(/공개 테스트케이스가 한 개 이상/)).toBeInTheDocument();

    await user.click(screen.getByLabelText(/숨김/));
    await user.click(screen.getByRole('button', { name: '출제' }));
    expect(await screen.findByRole('heading', { name: '별 찍기' })).toBeInTheDocument();
  });

  it('튜티가 C 코드를 제출하면 채점 결과가 표시된다', async () => {
    const user = userEvent.setup();
    renderApp('/teams/1/assignments/2', { userId: TUTEE });
    const editor = await screen.findByLabelText('코드');
    await user.clear(editor);
    await user.type(editor, 'int main(){{int a,b;scanf("%d %d",&a,&b);printf("%d",a+b);}');
    await user.click(screen.getByRole('button', { name: '제출' }));
    await waitFor(() => expect(screen.getByText('3 / 3 통과')).toBeInTheDocument(), { timeout: 6000 });
  }, 10000);

  it('튜터는 제출물을 채점한다', async () => {
    const user = userEvent.setup();
    renderApp('/teams/1/assignments/1/submissions/2', { userId: TUTOR });
    const score = await screen.findByLabelText('점수 (0~10)');
    await user.clear(score);
    await user.type(score, '11');
    expect(screen.getByRole('button', { name: '채점 저장' })).toBeDisabled();
    await user.clear(score);
    await user.type(score, '8');
    await user.click(screen.getByRole('button', { name: '채점 저장' }));
    await waitFor(() => expect(getDb().submissions.find((s) => s.id === 2)?.score).toBe(8));
  });
});

describe('TestResults', () => {
  const base: Submission = {
    id: 1, assignmentId: 2, userId: 2, userName: 'a', submittedAt: '', late: false, verdict: 'WRONG_ANSWER', score: 0, graded: false,
    files: [], code: '', compileMessage: null, comment: null,
    results: [
      { testCaseId: 1, hidden: false, verdict: 'WRONG_ANSWER', timeMs: 1, memoryKb: 1, input: '1 2', expectedOutput: '3', actualOutput: '0' },
      { testCaseId: 2, hidden: true, verdict: 'ACCEPTED', timeMs: 1, memoryKb: 1 },
    ],
  };
  it('공개 케이스의 오답만 입출력을 보여주고 숨김 케이스는 결과만 보여준다', () => {
    render(<TestResults submission={base} />);
    expect(screen.getByText('1 / 2 통과')).toBeInTheDocument();
    expect(screen.getByText('(숨김)')).toBeInTheDocument();
    expect(screen.getAllByText('기대 출력')).toHaveLength(1);
  });
  it('컴파일 오류 메시지를 보여준다', () => {
    render(<TestResults submission={{ ...base, verdict: 'COMPILE_ERROR', compileMessage: 'error: expected ;', results: [] }} />);
    expect(screen.getByText('error: expected ;')).toBeInTheDocument();
  });
});
