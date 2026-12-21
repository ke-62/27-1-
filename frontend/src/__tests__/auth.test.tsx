import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { renderApp } from '@/test/utils';
import { tokenStore } from '@/api/client';

describe('인증', () => {
  it('로그인하지 않으면 로그인 화면으로 보낸다', async () => {
    renderApp('/');
    expect(await screen.findByRole('heading', { name: '로그인' })).toBeInTheDocument();
  });

  it('잘못된 비밀번호면 오류를 보여준다', async () => {
    renderApp('/login');
    const user = userEvent.setup();
    await user.type(await screen.findByLabelText('아이디'), 'tutor');
    await user.type(screen.getByLabelText('비밀번호'), 'wrong');
    await user.click(screen.getByRole('button', { name: '로그인' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('올바르지 않습니다');
  });

  it('로그인하면 토큰을 저장하고 팀 목록으로 간다', async () => {
    renderApp('/login');
    const user = userEvent.setup();
    await user.type(await screen.findByLabelText('아이디'), 'tutor');
    await user.type(screen.getByLabelText('비밀번호'), 'password');
    await user.click(screen.getByRole('button', { name: '로그인' }));
    expect(await screen.findByText('C언어 기초 튜터링')).toBeInTheDocument();
    expect(tokenStore.get()).toBe('mock-token-1');
    expect(tokenStore.getRefresh()).toBe('mock-refresh-1');
  });

  it('액세스 토큰이 만료되면 재발급 토큰으로 갱신하고 이어서 요청한다', async () => {
    tokenStore.set('mock-token-1-expired', 'mock-refresh-1');
    renderApp('/');
    expect(await screen.findByText('C언어 기초 튜터링')).toBeInTheDocument();
    expect(tokenStore.get()).toBe('mock-token-1');
  });

  it('재발급 토큰도 유효하지 않으면 로그인 화면으로 보낸다', async () => {
    tokenStore.set('mock-token-1-expired', 'mock-refresh-999');
    renderApp('/');
    expect(await screen.findByRole('heading', { name: '로그인' })).toBeInTheDocument();
    await waitFor(() => expect(tokenStore.get()).toBeNull());
  });

  it('가입은 재학생 인증 후 계정 만들기 순서로 진행한다', async () => {
    renderApp('/signup');
    const user = userEvent.setup();
    await user.type(await screen.findByLabelText('학번'), '1234');
    await user.click(screen.getByRole('button', { name: '재학생 인증' }));
    expect(await screen.findByText('학번 8자리를 입력해 주세요.')).toBeInTheDocument();

    await user.clear(screen.getByLabelText('학번'));
    await user.type(screen.getByLabelText('학번'), '27000001');
    await user.type(screen.getByLabelText('포털 비밀번호'), 'portalpw');
    await user.click(screen.getByRole('button', { name: '재학생 인증' }));
    expect(await screen.findByText(/인증 완료/)).toBeInTheDocument();

    await user.type(screen.getByLabelText('아이디'), 'newbie');
    await user.type(screen.getByLabelText('비밀번호'), 'password1');
    await user.type(screen.getByLabelText('비밀번호 확인'), 'password1');
    await user.click(screen.getByRole('button', { name: '가입하기' }));
    expect(await screen.findByText('개인정보 수집 및 이용에 동의해 주세요.')).toBeInTheDocument();

    await user.click(screen.getByRole('checkbox'));
    await user.click(screen.getByRole('button', { name: '가입하기' }));
    await waitFor(() => expect(screen.getByText('아직 참여한 팀이 없습니다')).toBeInTheDocument());
  });
});
