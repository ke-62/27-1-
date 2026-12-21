import { Controller, useFieldArray, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { assignmentApi } from '@/api/endpoints';
import { errorMessage } from '@/api/client';
import { qk } from '@/api/queryKeys';
import { Button, Card, ErrorState, Field, PageHeader, Segmented } from '@/components/ui';
import { useSessions } from '@/hooks/queries';
import { useTeamContext } from '@/hooks/useTeamContext';
import { isoToLocalInput, localInputToIso } from '@/lib/format';

const testCaseSchema = z.object({
  input: z.string(),
  expectedOutput: z.string().min(1, '기대 출력을 입력해 주세요.'),
  hidden: z.boolean(),
});

const assignmentSchema = z
  .object({
    sessionId: z.string(),
    title: z.string().trim().min(1, '제목을 입력해 주세요.').max(100),
    description: z.string().trim().min(1, '설명을 입력해 주세요.').max(5000),
    type: z.enum(['MANUAL', 'CODE']),
    dueAt: z.string().min(1, '마감 기한을 정해 주세요.'),
    maxScore: z.coerce.number().int().min(1, '1점 이상').max(100, '100점 이하'),
    timeLimitMs: z.coerce.number().int().min(100).max(10000),
    memoryLimitMb: z.coerce.number().int().min(16).max(512),
    testCases: z.array(testCaseSchema),
  })
  .superRefine((v, ctx) => {
    if (v.type === 'CODE') {
      if (v.testCases.length === 0) ctx.addIssue({ code: 'custom', path: ['testCases'], message: '테스트케이스를 한 개 이상 추가해 주세요.' });
      else if (!v.testCases.some((t) => !t.hidden))
        ctx.addIssue({ code: 'custom', path: ['testCases'], message: '튜티가 볼 수 있는 공개 테스트케이스가 한 개 이상 필요합니다.' });
    }
  });
type Form = z.input<typeof assignmentSchema>;
type Parsed = z.output<typeof assignmentSchema>;

export function CreateAssignmentPage() {
  const { teamId, isTutor } = useTeamContext();
  const [params] = useSearchParams();
  const sessions = useSessions(teamId);
  const navigate = useNavigate();
  const qc = useQueryClient();
  const nextWeek = new Date(Date.now() + 7 * 86400000);
  nextWeek.setHours(23, 59, 0, 0);
  const { register, control, handleSubmit, watch, formState } = useForm<Form, unknown, Parsed>({
    resolver: zodResolver(assignmentSchema),
    defaultValues: {
      sessionId: params.get('sessionId') ?? '',
      title: '',
      description: '',
      type: 'MANUAL',
      dueAt: isoToLocalInput(nextWeek.toISOString()),
      maxScore: 10,
      timeLimitMs: 1000,
      memoryLimitMb: 128,
      testCases: [{ input: '', expectedOutput: '', hidden: false }],
    },
  });
  const cases = useFieldArray({ control, name: 'testCases' });
  const type = watch('type');
  const create = useMutation({
    mutationFn: (v: Parsed) =>
      assignmentApi.create(teamId, {
        sessionId: v.sessionId ? Number(v.sessionId) : null,
        title: v.title,
        description: v.description,
        type: v.type,
        dueAt: localInputToIso(v.dueAt),
        maxScore: v.maxScore,
        timeLimitMs: v.timeLimitMs,
        memoryLimitMb: v.memoryLimitMb,
        testCases: v.type === 'CODE' ? v.testCases : [],
      }),
    onSuccess: (a) => {
      qc.invalidateQueries({ queryKey: qk.assignments(teamId) });
      navigate(`/teams/${teamId}/assignments/${a.id}`, { replace: true });
    },
  });

  if (!isTutor) return <ErrorState error={new Error('과제 출제는 튜터만 할 수 있습니다.')} />;

  return (
    <>
      <PageHeader title="과제 출제" back={`/teams/${teamId}/assignments`} />
      <form className="space-y-4" noValidate onSubmit={handleSubmit((v) => create.mutate(v))}>
        <Field label="연결할 회차" htmlFor="sessionId">
          <select id="sessionId" className="input" {...register('sessionId')}>
            <option value="">연결 안 함</option>
            {sessions.data?.map((s) => (
              <option key={s.id} value={String(s.id)}>
                {s.number}회차
              </option>
            ))}
          </select>
        </Field>
        <div>
          <span className="label">과제 유형</span>
          <Controller
            control={control}
            name="type"
            render={({ field }) => (
              <Segmented
                name="과제 유형"
                value={field.value}
                onChange={field.onChange}
                options={[
                  { value: 'MANUAL', label: '손풀이, PDF (수동채점)' },
                  { value: 'CODE', label: 'C언어 (자동채점)' },
                ]}
              />
            )}
          />
        </div>
        <Field label="제목" htmlFor="title" error={formState.errors.title?.message}>
          <input id="title" className="input" {...register('title')} />
        </Field>
        <Field label="설명" htmlFor="description" error={formState.errors.description?.message} hint={type === 'CODE' ? '입력과 출력 형식을 함께 적어 주세요.' : undefined}>
          <textarea id="description" rows={6} className="input" {...register('description')} />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="마감 기한" htmlFor="dueAt" error={formState.errors.dueAt?.message}>
            <input id="dueAt" type="datetime-local" className="input" {...register('dueAt')} />
          </Field>
          <Field label="만점" htmlFor="maxScore" error={formState.errors.maxScore?.message}>
            <input id="maxScore" type="number" inputMode="numeric" className="input" {...register('maxScore')} />
          </Field>
        </div>

        {type === 'CODE' && (
          <Card title="채점 설정">
            <div className="mb-4 grid grid-cols-2 gap-3">
              <Field label="시간 제한 (ms)" htmlFor="timeLimitMs" error={formState.errors.timeLimitMs?.message}>
                <input id="timeLimitMs" type="number" className="input" {...register('timeLimitMs')} />
              </Field>
              <Field label="메모리 제한 (MB)" htmlFor="memoryLimitMb" error={formState.errors.memoryLimitMb?.message}>
                <input id="memoryLimitMb" type="number" className="input" {...register('memoryLimitMb')} />
              </Field>
            </div>
            <ul className="space-y-3">
              {cases.fields.map((f, i) => (
                <li key={f.id} className="rounded-xl border border-gray-200 p-3">
                  <div className="mb-2 flex items-center justify-between">
                    <span className="text-sm font-semibold">테스트케이스 {i + 1}</span>
                    <div className="flex items-center gap-3">
                      <label className="flex items-center gap-1 text-sm">
                        <input type="checkbox" {...register(`testCases.${i}.hidden`)} /> 숨김
                      </label>
                      <button type="button" className="text-sm text-red-600" onClick={() => cases.remove(i)} aria-label={`테스트케이스 ${i + 1} 삭제`}>
                        삭제
                      </button>
                    </div>
                  </div>
                  <div className="grid gap-2 sm:grid-cols-2">
                    <textarea className="input font-mono text-sm" rows={3} placeholder="입력" aria-label={`테스트케이스 ${i + 1} 입력`} {...register(`testCases.${i}.input`)} />
                    <textarea
                      className="input font-mono text-sm"
                      rows={3}
                      placeholder="기대 출력"
                      aria-label={`테스트케이스 ${i + 1} 기대 출력`}
                      {...register(`testCases.${i}.expectedOutput`)}
                    />
                  </div>
                  {formState.errors.testCases?.[i]?.expectedOutput && <p className="field-error">{formState.errors.testCases[i]?.expectedOutput?.message}</p>}
                </li>
              ))}
            </ul>
            {formState.errors.testCases?.root?.message && <p className="field-error">{formState.errors.testCases.root.message}</p>}
            {formState.errors.testCases?.message && <p className="field-error">{formState.errors.testCases.message}</p>}
            <Button variant="secondary" size="sm" className="mt-3" onClick={() => cases.append({ input: '', expectedOutput: '', hidden: true })}>
              + 테스트케이스 추가
            </Button>
            <p className="mt-2 text-xs text-gray-500">숨김 케이스는 튜티에게 입력과 출력이 보이지 않고 결과만 표시됩니다.</p>
          </Card>
        )}

        {create.isError && <p className="field-error">{errorMessage(create.error)}</p>}
        <Button type="submit" block size="lg" loading={create.isPending}>
          출제
        </Button>
      </form>
    </>
  );
}
