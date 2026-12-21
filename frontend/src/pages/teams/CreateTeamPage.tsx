import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useNavigate } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { teamApi } from '@/api/endpoints';
import { errorMessage } from '@/api/client';
import { qk } from '@/api/queryKeys';
import { Button, Card, Field, PageHeader, Segmented } from '@/components/ui';
import { usePrograms } from '@/hooks/queries';
import { TRACK_LABEL, findTrack } from '@/lib/programs';

const schema = z.object({
  name: z.string().trim().min(2, '팀명을 2자 이상 입력해 주세요.').max(40),
  subject: z.string().trim().min(1, '과목을 입력해 주세요.').max(40),
  program: z.enum(['STUDENT_LEARNING', 'FRESHMAN_SW']),
  track: z.enum(['CORE', 'PLUS']),
  centerTeamNumber: z.string().trim().regex(/^([1-9]\d*)?$/, '숫자만 입력해 주세요.'),
});
type Form = z.infer<typeof schema>;

export function CreateTeamPage() {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { data: programs } = usePrograms();
  const { register, handleSubmit, control, watch, formState } = useForm<Form>({
    resolver: zodResolver(schema),
    defaultValues: { name: '', subject: '', program: 'STUDENT_LEARNING', track: 'CORE', centerTeamNumber: '' },
  });
  const create = useMutation({
    mutationFn: teamApi.create,
    onSuccess: (team) => {
      qc.invalidateQueries({ queryKey: qk.teams });
      navigate(`/teams/${team.id}/members`, { replace: true });
    },
  });
  const program = watch('program');
  const track = watch('track');
  const criteria = findTrack(program, track, programs);

  return (
    <>
      <PageHeader title="튜터링 팀 개설" back="/" />
      <form onSubmit={handleSubmit((v) => create.mutate({ ...v, centerTeamNumber: v.centerTeamNumber ? Number(v.centerTeamNumber) : null }))} className="space-y-4" noValidate>
        <Field label="팀명" htmlFor="name" error={formState.errors.name?.message}>
          <input id="name" className="input" {...register('name')} />
        </Field>
        <Field label="과목" htmlFor="subject" error={formState.errors.subject?.message}>
          <input id="subject" className="input" placeholder="예: C프로그래밍" {...register('subject')} />
        </Field>
        <Field
          label="센터 팀 번호(선택)"
          htmlFor="centerTeamNumber"
          hint="선발 결과 공지 표의 순번입니다. 보고서 파일명(팀번호[팀명]N회차)에 쓰이며, 나중에 팀 정보에서 넣어도 됩니다."
          error={formState.errors.centerTeamNumber?.message}
        >
          <input id="centerTeamNumber" className="input" inputMode="numeric" {...register('centerTeamNumber')} />
        </Field>
        <div>
          <span className="label">프로그램 종류</span>
          <Controller
            control={control}
            name="program"
            render={({ field }) => (
              <Segmented
                name="프로그램 종류"
                value={field.value}
                onChange={field.onChange}
                options={(programs ?? []).map((p) => ({ value: p.program, label: p.label }))}
              />
            )}
          />
          <p className="mt-1 text-xs text-gray-500">프로그램에 따라 이수 기준과 보고서 양식이 정해집니다.</p>
        </div>
        <div>
          <span className="label">목표 구간</span>
          <Controller
            control={control}
            name="track"
            render={({ field }) => (
              <Segmented
                name="목표 구간"
                value={field.value}
                onChange={field.onChange}
                options={[
                  { value: 'CORE', label: TRACK_LABEL.CORE },
                  { value: 'PLUS', label: TRACK_LABEL.PLUS },
                ]}
              />
            )}
          />
        </div>
        <Card className="bg-gray-50">
          <p className="mb-2 text-sm font-semibold">{TRACK_LABEL[track]} 이수 기준</p>
          <ul className="grid grid-cols-2 gap-2 text-sm text-gray-700">
            <li>활동 {criteria.minSessions}회 이상</li>
            <li>회당 {criteria.minMinutesPerSession}분 이상</li>
            <li>총 {criteria.minTotalMinutes}분 이상</li>
            <li>오프라인 {criteria.minOfflineSessions}회 이상</li>
          </ul>
        </Card>
        {create.isError && <p className="field-error" role="alert">{errorMessage(create.error)}</p>}
        <Button type="submit" block size="lg" loading={create.isPending}>
          팀 개설하고 초대코드 받기
        </Button>
      </form>
    </>
  );
}
