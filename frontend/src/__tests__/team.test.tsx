import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { renderApp, TUTOR, TUTEE } from '@/test/utils';
import { getDb } from '@/mocks/db';

describe('팀과 이수 현황', () => {
  it('대시보드는 90분 이상 회차만 세고 미제출 보고서를 알린다', async () => {
    renderApp('/teams/1', { userId: TUTOR });
    expect(await screen.findByRole('heading', { name: '이수 현황' })).toBeInTheDocument();
    // 시드: 4회 중 3회차가 80분 → 유효 3회, 300분
    const bar = await screen.findByRole('progressbar', { name: '활동 횟수' });
    expect(bar).toHaveAttribute('aria-valuenow', String(Math.round((3 / 7) * 100)));
    expect(screen.getByText('4회차 주간보고서를 아직 제출하지 않았습니다. →')).toBeInTheDocument();
    expect(screen.getByText(/90분 미만 회차가 1회/)).toBeInTheDocument();
  });

  it('튜터는 체크리스트를 바꿀 수 있고 튜티는 못 바꾼다', async () => {
    const user = userEvent.setup();
    const { unmount } = renderApp('/teams/1', { userId: TUTOR });
    const survey = await screen.findByRole('checkbox', { name: '중간 설문 응답' });
    expect(survey).toBeEnabled();
    await user.click(survey);
    await waitFor(() => expect(screen.getByRole('checkbox', { name: '중간 설문 응답' })).toBeChecked());
    unmount();

    renderApp('/teams/1', { userId: TUTEE });
    expect(await screen.findByRole('checkbox', { name: 'OT 참석' })).toBeDisabled();
  });

  it('튜터는 참여 요청을 승인한다', async () => {
    const user = userEvent.setup();
    renderApp('/teams/1/members', { userId: TUTOR });
    const pending = await screen.findByText('참여 요청 1건');
    const card = pending.closest('section')!;
    await user.click(within(card).getByRole('button', { name: '승인' }));
    expect(await screen.findByText('팀원 4명')).toBeInTheDocument();
  });

  it('튜티는 초대코드로 참여 요청을 보낸다', async () => {
    const user = userEvent.setup();
    renderApp('/join?code=WRONG1', { userId: 4 });
    await user.click(await screen.findByRole('button', { name: '참여 요청' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('초대코드를 다시 확인');
  });

  it('튜터는 보고서 파일명에 쓸 센터 팀 번호를 저장한다', async () => {
    const user = userEvent.setup();
    renderApp('/teams/1/members', { userId: TUTOR });
    const input = await screen.findByLabelText('센터 팀 번호');
    expect(input).toHaveValue('12');
    await user.clear(input);
    await user.type(input, '7');
    await user.click(screen.getByRole('button', { name: '저장' }));
    await waitFor(() => expect(getDb().teams[0].centerTeamNumber).toBe(7));
  });
});
