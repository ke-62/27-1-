import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { renderApp, TUTOR, TUTEE } from '@/test/utils';
import { getDb } from '@/mocks/db';

describe('회차 기록과 출석', () => {
  it('튜터가 회차를 시작하면 출석 코드가 보이고, 튜티는 그 코드로 출석한다', async () => {
    const user = userEvent.setup();
    const { unmount } = renderApp('/teams/1/sessions', { userId: TUTOR });
    await startSession(user);
    const code = (await screen.findByTestId('attendance-code')).textContent!;
    expect(code).toMatch(/^\d{4}$/);
    expect(screen.getByRole('heading', { name: '5회차' })).toBeInTheDocument();
    unmount();

    const live = getDb().sessions.find((s) => s.status === 'IN_PROGRESS')!;
    renderApp(`/teams/1/sessions/${live.id}`, { userId: TUTEE });
    const input = await screen.findByLabelText('출석 코드');
    await user.type(input, code === '0000' ? '1111' : '0000');
    await user.click(screen.getByRole('button', { name: '출석' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('출석 코드가 올바르지 않습니다');

    await user.clear(input);
    await user.type(input, code);
    await user.click(screen.getByRole('button', { name: '출석' }));
    expect(await screen.findByText('출석 완료')).toBeInTheDocument();
  });

  it('90분 전에 종료하려 하면 한 번 더 확인한다', async () => {
    const user = userEvent.setup();
    renderApp('/teams/1/sessions', { userId: TUTOR });
    await startSession(user);
    await user.click(await screen.findByRole('button', { name: '회차 종료' }));
    expect(screen.getByText(/이수 횟수에 포함되지 않습니다/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: '종료' }));
    expect(await screen.findByRole('link', { name: '주간보고서 작성' })).toBeInTheDocument();
  });

  it('오프라인 회차는 건물을 입력해야 시작할 수 있고 즐겨찾기로 채울 수 있다', async () => {
    const user = userEvent.setup();
    renderApp('/teams/1/sessions', { userId: TUTOR });
    const building = await screen.findByLabelText('건물');
    await user.clear(building);
    expect(screen.getByRole('button', { name: '회차 시작' })).toBeDisabled();
    await user.click(await screen.findByRole('button', { name: '학술정보원 3층 그룹스터디실' }));
    expect(building).toHaveValue('학술정보원');
    expect(screen.getByRole('button', { name: '회차 시작' })).toBeEnabled();
  });
});

async function startSession(user: ReturnType<typeof userEvent.setup>) {
  // 즐겨찾기 장소가 채워져 시작 버튼이 활성화될 때까지 기다린다.
  const btn = await screen.findByRole('button', { name: '회차 시작' });
  await waitFor(() => expect(btn).toBeEnabled());
  await user.click(btn);
}
