import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMutation } from '@tanstack/react-query';
import { reportApi } from '@/api/endpoints';
import { errorMessage } from '@/api/client';
import { Button, Card, ErrorState, Field, Loading, PageHeader } from '@/components/ui';
import { useToast } from '@/components/Toast';
import { useInvalidateSession, useWeeklyReport } from '@/hooks/queries';
import { useNumberParam, useTeamContext } from '@/hooks/useTeamContext';
import { useAuth } from '@/features/auth/AuthContext';
import clsx from 'clsx';

const SCALE = [
  { v: 1, label: '어려웠다' },
  { v: 2, label: '조금 어려웠다' },
  { v: 3, label: '보통' },
  { v: 4, label: '이해했다' },
  { v: 5, label: '완전히 이해했다' },
];

export function TuteeEvaluationPage() {
  const { teamId, isTutor } = useTeamContext();
  const sessionId = useNumberParam('sessionId');
  const { user } = useAuth();
  const q = useWeeklyReport(sessionId);
  const mine = q.data?.tuteeEvaluations.find((e) => e.userId === user?.id);
  const [score, setScore] = useState<number | null>(null);
  const [comment, setComment] = useState<string | null>(null);
  const navigate = useNavigate();
  const toast = useToast();
  const invalidate = useInvalidateSession();
  const save = useMutation({
    mutationFn: () => reportApi.evaluate(sessionId, { understanding: (score ?? mine?.understanding)!, comment: comment ?? mine?.comment ?? '' }),
    onSuccess: () => {
      invalidate(teamId, sessionId);
      toast.show('활동평가를 제출했습니다.', 'success');
      navigate(`/teams/${teamId}/sessions/${sessionId}`);
    },
    onError: (e) => toast.show(errorMessage(e), 'error'),
  });

  if (isTutor) return <ErrorState error={new Error('활동평가는 튜티가 입력합니다.')} />;
  if (q.isPending) return <Loading />;
  if (q.isError) return <ErrorState error={q.error} />;
  const current = score ?? mine?.understanding ?? null;

  return (
    <>
      <PageHeader title={`${q.data.sessionNumber}회차 활동평가`} subtitle="튜터의 주간보고서에 반영됩니다." back={`/teams/${teamId}/sessions/${sessionId}`} />
      <Card>
        <div className="space-y-4">
          <div>
            <span className="label">오늘 학습 내용을 얼마나 이해했나요?</span>
            <div className="grid grid-cols-5 gap-1" role="radiogroup" aria-label="이해도">
              {SCALE.map((s) => (
                <button
                  key={s.v}
                  type="button"
                  role="radio"
                  aria-checked={current === s.v}
                  onClick={() => setScore(s.v)}
                  className={clsx(
                    'flex flex-col items-center rounded-lg border px-1 py-2 text-xs',
                    current === s.v ? 'border-brand-600 bg-brand-50 text-brand-700' : 'border-gray-200 text-gray-600',
                  )}
                >
                  <span className="text-lg font-bold">{s.v}</span>
                  {s.label}
                </button>
              ))}
            </div>
          </div>
          <Field label="참여 소감 (선택)" htmlFor="comment">
            <textarea id="comment" rows={4} className="input" maxLength={500} value={comment ?? mine?.comment ?? ''} onChange={(e) => setComment(e.target.value)} />
          </Field>
          <Button block size="lg" disabled={current == null} loading={save.isPending} onClick={() => save.mutate()}>
            {mine?.submittedAt ? '수정해서 제출' : '제출'}
          </Button>
        </div>
      </Card>
    </>
  );
}
