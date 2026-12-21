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

const weeklySchema = z.object({
  learningMethod: z.string().trim().min(1, '학습 방식을 입력해 주세요.').max(200),
  textbook: z.string().trim().max(200),
  topic: z.string().trim().min(1, '주제를 입력해 주세요.').max(200),
  content: z.string().trim().min(10, '학습 내용을 10자 이상 입력해 주세요.').max(2000),
  achievements: z.string().trim().min(1, '주요 성과를 입력해 주세요.').max(1000),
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
      await downloadFile(reportApi.weeklyDocxPath(sessionId), `주간보고서_${team.name}_${r.sessionNumber}회차.docx`);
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
        <WeeklyReportPreview report={r} teamName={team.name} />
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
  const { register, handleSubmit, formState, reset } = useForm<WeeklyForm>({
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

  const hasGroup = r.evidences.some((e) => e.kind === 'GROUP');
  const hasContent = r.evidences.some((e) => e.kind === 'CONTENT');
  const missingEval = r.tuteeEvaluations.filter((e) => !e.submittedAt);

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
          <Field label="교재" htmlFor="textbook" error={formState.errors.textbook?.message}>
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
        </div>
      </Card>

      {r.tuteeEvaluations.length > 0 && (
        <Card title="튜티 활동평가">
          <ul className="space-y-1 text-sm">
            {r.tuteeEvaluations.map((e) => (
              <li key={e.userId} className="flex justify-between">
                <span>{e.name}</span>
                {e.submittedAt ? <Badge tone="green">이해도 {e.understanding}</Badge> : <Badge tone="yellow">미입력</Badge>}
              </li>
            ))}
          </ul>
          {missingEval.length > 0 && <p className="mt-2 text-xs text-gray-500">튜티가 회차 화면에서 직접 입력합니다.</p>}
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
  return { learningMethod: r.learningMethod, textbook: r.textbook, topic: r.topic, content: r.content, achievements: r.achievements };
}
