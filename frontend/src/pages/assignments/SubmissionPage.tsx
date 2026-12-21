import { useEffect, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { assignmentApi } from '@/api/endpoints';
import { errorMessage } from '@/api/client';
import { qk } from '@/api/queryKeys';
import { Badge, Button, Card, ErrorState, Field, Loading, PageHeader } from '@/components/ui';
import { CodeEditor } from '@/components/CodeEditor';
import { TestResults } from '@/components/TestResults';
import { useToast } from '@/components/Toast';
import { useAssignment, useSubmission } from '@/hooks/queries';
import { useNumberParam, useTeamContext } from '@/hooks/useTeamContext';
import { formatDateTime } from '@/lib/format';
import { SignedImage } from '@/components/SignedImage';

export function SubmissionPage() {
  const { teamId, isTutor } = useTeamContext();
  const assignmentId = useNumberParam('assignmentId');
  const submissionId = useNumberParam('submissionId');
  const a = useAssignment(assignmentId);
  const q = useSubmission(submissionId);
  if (q.isPending || a.isPending) return <Loading />;
  if (q.isError) return <ErrorState error={q.error} />;
  if (a.isError) return <ErrorState error={a.error} />;
  const s = q.data;

  return (
    <>
      <PageHeader
        title={`${s.userName}의 제출`}
        subtitle={`${a.data.title} / ${formatDateTime(s.submittedAt)}`}
        back={`/teams/${teamId}/assignments/${assignmentId}`}
        action={s.late ? <Badge tone="red">지각</Badge> : undefined}
      />
      <div className="space-y-4">
        {s.code != null && (
          <Card title="제출 코드">
            <CodeEditor value={s.code} readOnly height={320} />
          </Card>
        )}
        {a.data.type === 'CODE' && (
          <Card title="채점 결과">
            <TestResults submission={s} />
          </Card>
        )}
        {s.files.length > 0 && (
          <Card title="제출 파일">
            <div className="grid gap-3 sm:grid-cols-2">
              {s.files.map((f) =>
                f.contentType.startsWith('image/') ? (
                  <a key={f.id} href={f.url} target="_blank" rel="noreferrer">
                    <SignedImage src={f.url} alt={f.name} className="w-full rounded-lg border" />
                  </a>
                ) : (
                  <a key={f.id} href={f.url} target="_blank" rel="noreferrer" className="rounded-lg border p-3 text-sm text-brand-700 underline">
                    {f.name}
                  </a>
                ),
              )}
            </div>
          </Card>
        )}
        {isTutor ? (
          <GradeForm submissionId={s.id} assignmentId={assignmentId} maxScore={a.data.maxScore} initialScore={s.score} initialComment={s.comment} />
        ) : (
          s.comment && <Card title="튜터 코멘트">{s.comment}</Card>
        )}
      </div>
    </>
  );
}

function GradeForm({
  submissionId,
  assignmentId,
  maxScore,
  initialScore,
  initialComment,
}: {
  submissionId: number;
  assignmentId: number;
  maxScore: number;
  initialScore: number | null;
  initialComment: string | null;
}) {
  const [score, setScore] = useState(initialScore != null ? String(initialScore) : '');
  const [comment, setComment] = useState(initialComment ?? '');
  useEffect(() => {
    if (initialScore != null) setScore((prev) => (prev === '' ? String(initialScore) : prev));
  }, [initialScore]);
  const qc = useQueryClient();
  const toast = useToast();
  const n = Number(score);
  const invalid = score === '' || !Number.isInteger(n) || n < 0 || n > maxScore;
  const grade = useMutation({
    mutationFn: () => assignmentApi.grade(submissionId, { score: n, comment: comment.trim() }),
    onSuccess: (s) => {
      qc.setQueryData(qk.submission(submissionId), s);
      qc.invalidateQueries({ queryKey: qk.submissions(assignmentId) });
      toast.show('채점을 저장했습니다.', 'success');
    },
    onError: (e) => toast.show(errorMessage(e), 'error'),
  });
  return (
    <Card title="채점">
      <div className="space-y-3">
        <Field label={`점수 (0~${maxScore})`} htmlFor="score" error={score !== '' && invalid ? `0~${maxScore} 사이 정수를 입력해 주세요.` : undefined}>
          <input id="score" type="number" inputMode="numeric" className="input" value={score} onChange={(e) => setScore(e.target.value)} />
        </Field>
        <Field label="코멘트" htmlFor="comment">
          <textarea id="comment" rows={4} className="input" value={comment} onChange={(e) => setComment(e.target.value)} />
        </Field>
        <Button block size="lg" disabled={invalid} loading={grade.isPending} onClick={() => grade.mutate()}>
          채점 저장
        </Button>
      </div>
    </Card>
  );
}
