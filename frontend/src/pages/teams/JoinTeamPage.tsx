import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { teamApi } from '@/api/endpoints';
import { errorMessage } from '@/api/client';
import { qk } from '@/api/queryKeys';
import { Button, Field, PageHeader } from '@/components/ui';
import { useToast } from '@/components/Toast';

const schema = z.object({ inviteCode: z.string().trim().min(4, '초대코드를 입력해 주세요.') });

export function JoinTeamPage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const toast = useToast();
  const { register, handleSubmit, formState } = useForm<z.infer<typeof schema>>({
    resolver: zodResolver(schema),
    defaultValues: { inviteCode: params.get('code') ?? '' },
  });
  const join = useMutation({
    mutationFn: (code: string) => teamApi.join(code),
    onSuccess: (team) => {
      qc.invalidateQueries({ queryKey: qk.teams });
      toast.show(`${team.name} 팀에 참여를 요청했습니다. 튜터 승인을 기다려 주세요.`, 'success');
      navigate('/', { replace: true });
    },
  });
  return (
    <>
      <PageHeader title="초대코드로 참여" subtitle="튜터에게 받은 6자리 코드를 입력하세요." back="/" />
      <form onSubmit={handleSubmit((v) => join.mutate(v.inviteCode))} className="space-y-4" noValidate>
        <Field label="초대코드" htmlFor="inviteCode" error={formState.errors.inviteCode?.message}>
          <input
            id="inviteCode"
            className="input text-center font-mono text-2xl uppercase tracking-[0.4em]"
            maxLength={6}
            autoCapitalize="characters"
            autoComplete="off"
            {...register('inviteCode')}
          />
        </Field>
        {join.isError && <p className="field-error" role="alert">{errorMessage(join.error)}</p>}
        <Button type="submit" block size="lg" loading={join.isPending}>
          참여 요청
        </Button>
      </form>
    </>
  );
}
