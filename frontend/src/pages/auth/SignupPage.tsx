import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Link, useNavigate } from 'react-router-dom';
import { useMutation } from '@tanstack/react-query';
import { authApi } from '@/api/endpoints';
import { errorMessage } from '@/api/client';
import type { PortalVerifyResponse } from '@/api/types';
import { Button, Field } from '@/components/ui';
import { useAuth } from '@/features/auth/AuthContext';
import { AuthShell } from './LoginPage';

const portalSchema = z.object({
  portalId: z.string().regex(/^\d{8}$/, '학번 8자리를 입력해 주세요.'),
  portalPassword: z.string().min(1, '포털 비밀번호를 입력해 주세요.'),
});

const accountSchema = z
  .object({
    loginId: z.string().regex(/^[a-z0-9_]{4,20}$/, '영문 소문자, 숫자, _ 로 4~20자'),
    password: z.string().min(8, '8자 이상 입력해 주세요.'),
    passwordConfirm: z.string(),
    agree: z.literal(true, { errorMap: () => ({ message: '개인정보 수집 및 이용에 동의해 주세요.' }) }),
  })
  .refine((v) => v.password === v.passwordConfirm, { message: '비밀번호가 일치하지 않습니다.', path: ['passwordConfirm'] });

export function SignupPage() {
  const [verified, setVerified] = useState<PortalVerifyResponse | null>(null);
  return (
    <AuthShell title="회원가입" subtitle={verified ? '서비스에서 쓸 계정을 만들어 주세요.' : '세종대학교 포털 계정으로 재학생 여부를 한 번만 확인합니다.'}>
      <ol className="mb-6 flex gap-2 text-xs font-semibold">
        <li className={verified ? 'text-gray-400' : 'text-brand-700'}>1. 재학생 인증</li>
        <li className="text-gray-300">/</li>
        <li className={verified ? 'text-brand-700' : 'text-gray-400'}>2. 계정 만들기</li>
      </ol>
      {verified ? <AccountStep verified={verified} /> : <PortalStep onVerified={setVerified} />}
      <p className="mt-6 text-center text-sm text-gray-600">
        이미 계정이 있나요?{' '}
        <Link to="/login" className="font-semibold text-brand-700">
          로그인
        </Link>
      </p>
    </AuthShell>
  );
}

function PortalStep({ onVerified }: { onVerified: (v: PortalVerifyResponse) => void }) {
  const { register, handleSubmit, formState } = useForm<z.infer<typeof portalSchema>>({ resolver: zodResolver(portalSchema) });
  const verify = useMutation({ mutationFn: authApi.portalVerify, onSuccess: onVerified });
  return (
    <form onSubmit={handleSubmit((v) => verify.mutate(v))} className="space-y-4" noValidate>
      <Field label="학번" htmlFor="portalId" error={formState.errors.portalId?.message}>
        <input id="portalId" inputMode="numeric" className="input" {...register('portalId')} />
      </Field>
      <Field label="포털 비밀번호" htmlFor="portalPassword" error={formState.errors.portalPassword?.message}>
        <input id="portalPassword" type="password" className="input" autoComplete="off" {...register('portalPassword')} />
      </Field>
      <p className="rounded-lg bg-gray-50 p-3 text-xs text-gray-600">
        포털 비밀번호는 재학생 확인에만 쓰이며 서비스에 저장되지 않습니다. 이후 로그인은 아래에서 만드는 서비스 계정으로 합니다.
      </p>
      {verify.isError && <p className="field-error" role="alert">{errorMessage(verify.error)}</p>}
      <Button type="submit" block size="lg" loading={verify.isPending}>
        재학생 인증
      </Button>
    </form>
  );
}

function AccountStep({ verified }: { verified: PortalVerifyResponse }) {
  const { signIn } = useAuth();
  const navigate = useNavigate();
  const { register, handleSubmit, formState } = useForm<z.infer<typeof accountSchema>>({ resolver: zodResolver(accountSchema) });
  const signup = useMutation({
    mutationFn: authApi.signup,
    onSuccess: (res) => {
      signIn(res);
      navigate('/', { replace: true });
    },
  });
  return (
    <form
      onSubmit={handleSubmit((v) => signup.mutate({ verificationToken: verified.verificationToken, loginId: v.loginId, password: v.password }))}
      className="space-y-4"
      noValidate
    >
      <div className="rounded-lg bg-green-50 p-3 text-sm text-green-800">
        {verified.name} ({verified.studentId}, {verified.department}) 인증 완료
      </div>
      <Field label="아이디" htmlFor="loginId" error={formState.errors.loginId?.message}>
        <input id="loginId" className="input" autoComplete="username" {...register('loginId')} />
      </Field>
      <Field label="비밀번호" htmlFor="password" error={formState.errors.password?.message}>
        <input id="password" type="password" className="input" autoComplete="new-password" {...register('password')} />
      </Field>
      <Field label="비밀번호 확인" htmlFor="passwordConfirm" error={formState.errors.passwordConfirm?.message}>
        <input id="passwordConfirm" type="password" className="input" autoComplete="new-password" {...register('passwordConfirm')} />
      </Field>
      <label className="flex items-start gap-2 text-sm text-gray-700">
        <input type="checkbox" className="mt-1" {...register('agree')} />
        <span>
          개인정보 수집 및 이용에 동의합니다. 증빙사진은 학기 종료 후 정해진 보관 기간이 지나면 삭제되며, 위치 정보는 수집하지 않습니다.
        </span>
      </label>
      {formState.errors.agree && <p className="field-error">{formState.errors.agree.message}</p>}
      {signup.isError && <p className="field-error" role="alert">{errorMessage(signup.error)}</p>}
      <Button type="submit" block size="lg" loading={signup.isPending}>
        가입하기
      </Button>
    </form>
  );
}
