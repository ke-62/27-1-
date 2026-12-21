import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { downloadFile, errorMessage } from '@/api/client';
import { reportApi } from '@/api/endpoints';
import { qk } from '@/api/queryKeys';
import type { WeeklyReport } from '@/api/types';
import { Badge, Button, Card, ErrorState, Field, Loading, PageHeader, Segmented } from '@/components/ui';
import { WeeklyReportPreview } from '@/components/WeeklyReportPreview';
import { useToast } from '@/components/Toast';
import { useInvalidateSession, useWeeklyReport } from '@/hooks/queries';
import { useNumberParam, useTeamContext } from '@/hooks/useTeamContext';
import { formatDate, formatMinutes, formatTime, placeToString } from '@/lib/format';
import { weeklyReportFileName } from '@/lib/reportFile';

const weeklySchema = z.object({
  learningMethod: z.string().trim().min(1, '학습 방식을 입력해 주세요.').max(200),
  textbook: z.string().trim().max(200),
  topic: z.string().trim().min(1, '주제를 입력해 주세요.').max(200),
  content: z.string().trim().min(10, '학습 내용을 10자 이상 입력해 주세요.').max(2000),
  achievements: z.string().trim().min(1, '주요 성과를 입력해 주세요.').max(1000),
  suggestions: z.string().trim().max(1000),
  tuteeEvaluations: z.array(z.object({ userId: z.number(), text: z.string().max(1000) })),
});
type WeeklyForm = z.infer<typeof weeklySchema>;

export function WeeklyReportPage() {
  const { teamId, team, isTutor } = useTeamContext();
  const sessionId = useNumberParam('sessionId');
  const q = useWeeklyReport(sessionId);
  const [view, setView] = useState<'edit' | 'preview'>(isTutor ? 'edit' : 'preview');
  const toast = useToast();
  const [downloading, setDownloading] = useState(false);

  if (q.isPending || !team) return <Loading />;
  if (q.isError) return <ErrorState error={q.error} onRetry={() => q.refetch()} />;
  const r = q.data;
  const submitted = r.status === 'SUBMITTED';

  const download = async () => {
    setDownloading(true);
    try {
      await downloadFile(reportApi.weeklyDocxPath(sessionId), weeklyReportFileName(r.teamNumber, team.name, r.sessionNumber));
    } catch (e) {
      toast.show(errorMessage(e), 'error');
    } finally {
      setDownloading(false);
    }
  };

  return (
    <>
      <PageHeader
        title={`${r.sessionNumber}회차 주간보고서`}
        back={`/teams/${teamId}/sessions/${sessionId}`}
        action={<Badge tone={submitted ? 'green' : 'yellow'}>{submitted ? '제출 완료' : '작성 중'}</Badge>}
      />
      {isTutor && !submitted && (
        <div className="mb-4">
          <Segmented
            name="보기"
            value={view}
            onChange={setView}
            options={[
              { value: 'edit', label: '작성' },
              { value: 'preview', label: '미리보기' },
            ]}
          />
        </div>
      )}
      {view === 'edit' && isTutor && !submitted ? (
        <WeeklyEditor report={r} onPreview={() => setView('preview')} />
      ) : (
        <WeeklyReportPreview report={r} />
      )}
      <Button variant="secondary" block className="mt-4" onClick={download} loading={downloading}>
        양식 파일 내려받기
      </Button>
    </>
  );
}

function WeeklyEditor({ report: r, onPreview }: { report: WeeklyReport; onPreview: () => void }) {
  const qc = useQueryClient();
  const toast = useToast();
  const invalidate = useInvalidateSession();
  const { register, handleSubmit, formState, reset, getValues, setValue } = useForm<WeeklyForm>({
    resolver: zodResolver(weeklySchema),
    defaultValues: pick(r),
  });
  useEffect(() => reset(pick(r)), [r, reset]);

  const save = useMutation({
    mutationFn: (v: WeeklyForm) => reportApi.saveWeekly(r.sessionId, v),
    onSuccess: (next) => qc.setQueryData(qk.weekly(r.sessionId), next),
  });
  const submit = useMutation({
    mutationFn: async (v: WeeklyForm) => {
      await reportApi.saveWeekly(r.sessionId, v);
      return reportApi.submitWeekly(r.sessionId);
    },
    onSuccess: (next) => {
      qc.setQueryData(qk.weekly(r.sessionId), next);
      invalidate(r.teamId, r.sessionId);
      toast.show('주간보고서를 제출 완료로 표시했습니다.', 'success');
      onPreview();
    },
    onError: (e) => toast.show(errorMessage(e), 'error'),
  });

  const addHybridNote = () => {
    const note = '온라인 동시 참여 진행';
    const current = getValues('suggestions').trim();
    if (!current.includes(note)) setValue('suggestions', current ? `${current}\n${note}` : note, { shouldDirty: true });
  };

  const hasGroup = r.evidences.some((e) => e.kind === 'GROUP');
  const hasContent = r.evidences.some((e) => e.kind === 'CONTENT');

  return (
    <form className="space-y-4" noValidate onSubmit={handleSubmit((v) => submit.mutate(v))}>
      <Card title="자동으로 채워진 항목">
        <dl className="grid grid-cols-[5rem_1fr] gap-x-3 gap-y-1.5 text-sm">
          <dt className="text-gray-500">일시</dt>
          <dd>
            {formatDate(r.date)} {formatTime(r.startedAt)}~{formatTime(r.endedAt)} ({formatMinutes(r.durationMinutes)})
          </dd>
          <dt className="text-gray-500">장소</dt>
          <dd>{r.mode === 'ONLINE' ? '온라인' : placeToString(r.place)}</dd>
          <dt className="text-gray-500">작성자</dt>
          <dd>{r.author}</dd>
          <dt className="text-gray-500">참석자</dt>
          <dd>{r.attendees.join(', ') || '-'}</dd>
          <dt className="text-gray-500">결석자</dt>
          <dd>{r.absentees.join(', ') || '없음'}</dd>
          <dt className="text-gray-500">증빙</dt>
          <dd className="flex gap-1">
            <Badge tone={hasGroup ? 'green' : 'red'}>단체사진 {hasGroup ? '있음' : '없음'}</Badge>
            <Badge tone={hasContent ? 'green' : 'red'}>학습 내용 {hasContent ? '있음' : '없음'}</Badge>
          </dd>
        </dl>
      </Card>

      <Card title="튜터 입력 항목">
        <div className="space-y-3">
          <Field label="학습 방식" htmlFor="learningMethod" error={formState.errors.learningMethod?.message}>
            <input id="learningMethod" className="input" placeholder="예: 개념 설명 후 문제 풀이" {...register('learningMethod')} />
          </Field>
          <Field label="교재 및 참고자료" htmlFor="textbook" error={formState.errors.textbook?.message}>
            <input id="textbook" className="input" {...register('textbook')} />
          </Field>
          <Field label="주제" htmlFor="topic" error={formState.errors.topic?.message}>
            <input id="topic" className="input" {...register('topic')} />
          </Field>
          <Field label="내용" htmlFor="content" error={formState.errors.content?.message}>
            <textarea id="content" rows={5} className="input" {...register('content')} />
          </Field>
          <Field label="주요 성과" htmlFor="achievements" error={formState.errors.achievements?.message}>
            <textarea id="achievements" rows={3} className="input" {...register('achievements')} />
          </Field>
          <Field
            label="개선점 및 건의"
            htmlFor="suggestions"
            hint="진행하며 어려웠던 점, 건의사항. 일부 튜티가 온라인으로 함께 참여했다면 아래 버튼으로 문구를 넣어 주세요."
            error={formState.errors.suggestions?.message}
          >
            <textarea id="suggestions" rows={2} className="input" {...register('suggestions')} />
          </Field>
          <Button type="button" variant="ghost" size="sm" onClick={addHybridNote}>
            "온라인 동시 참여 진행" 넣기
          </Button>
        </div>
      </Card>

      {r.tuteeEvaluations.length > 0 && (
        <Card title="튜티별 활동평가">
          <p className="mb-3 text-xs text-gray-500">
            이 회차 과제에 남긴 점수와 코멘트(C언어 과제는 자동채점 결과 포함)로 채워졌습니다. 필요한 부분만 다듬어 주세요. 비우고 저장하면 자동 초안으로 돌아갑니다.
          </p>
          <div className="space-y-4">
            {r.tuteeEvaluations.map((e, i) => (
              <div key={e.userId}>
                <input type="hidden" {...register(`tuteeEvaluations.${i}.userId`, { valueAsNumber: true })} />
                <div className="mb-1 flex flex-wrap items-center gap-1">
                  <span className="mr-1 text-sm font-medium">{e.name}</span>
                  {e.sources.length === 0 && <Badge tone="gray">연결된 과제 없음</Badge>}
                  {e.sources.map((src) => (
                    <Badge key={src.assignmentId} tone={!src.submitted ? 'red' : src.score === null ? 'yellow' : 'green'}>
                      {src.title} {!src.submitted ? '미제출' : src.score === null ? '채점 전' : `${src.score}/${src.maxScore}`}
                      {src.total ? ` (${src.passed}/${src.total} 통과)` : ''}
                    </Badge>
                  ))}
                  {e.editedByTutor && <Badge tone="blue">수정함</Badge>}
                </div>
                <Field label={`${e.name} 활동평가`} htmlFor={`eval-${e.userId}`} hideLabel error={formState.errors.tuteeEvaluations?.[i]?.text?.message}>
                  <textarea id={`eval-${e.userId}`} rows={3} className="input" {...register(`tuteeEvaluations.${i}.text`)} />
                </Field>
              </div>
            ))}
          </div>
        </Card>
      )}

      <div className="grid grid-cols-2 gap-2">
        <Button
          variant="secondary"
          loading={save.isPending}
          onClick={handleSubmit((v) =>
            save.mutate(v, { onSuccess: () => toast.show('임시 저장했습니다.', 'success'), onError: (e) => toast.show(errorMessage(e), 'error') }),
          )}
        >
          임시 저장
        </Button>
        <Button type="submit" loading={submit.isPending} disabled={!hasGroup || !hasContent}>
          작성 완료
        </Button>
      </div>
      {(!hasGroup || !hasContent) && <p className="text-center text-xs text-red-600">단체사진과 학습 내용 사진을 모두 찍어야 완료할 수 있습니다.</p>}
    </form>
  );
}

function pick(r: WeeklyReport): WeeklyForm {
  return {
    learningMethod: r.learningMethod,
    textbook: r.textbook,
    topic: r.topic,
    content: r.content,
    achievements: r.achievements,
    suggestions: r.suggestions,
    tuteeEvaluations: r.tuteeEvaluations.map((e) => ({ userId: e.userId, text: e.text })),
  };
}
