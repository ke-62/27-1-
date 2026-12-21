import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { assignmentApi } from '@/api/endpoints';
import { errorMessage } from '@/api/client';
import { qk } from '@/api/queryKeys';
import type { Assignment } from '@/api/types';
import { Badge, Button, Card, EmptyState, ErrorState, Loading, PageHeader } from '@/components/ui';
import { CodeEditor, C_TEMPLATE } from '@/components/CodeEditor';
import { TestResults } from '@/components/TestResults';
import { VerdictBadge } from '@/components/VerdictBadge';
import { useToast } from '@/components/Toast';
import { useAssignment, useMySubmissions, useSubmissions } from '@/hooks/queries';
import { useNumberParam, useTeamContext } from '@/hooks/useTeamContext';
import { formatDateTime } from '@/lib/format';

export function AssignmentDetailPage() {
  const { teamId, isTutor } = useTeamContext();
  const assignmentId = useNumberParam('assignmentId');
  const q = useAssignment(assignmentId);
  if (q.isPending) return <Loading />;
  if (q.isError) return <ErrorState error={q.error} onRetry={() => q.refetch()} />;
  const a = q.data;
  const closed = new Date(a.dueAt) < new Date();

  return (
    <>
      <PageHeader
        title={a.title}
        subtitle={`${a.sessionNumber ? `${a.sessionNumber}회차 / ` : ''}마감 ${formatDateTime(a.dueAt)} / ${a.maxScore}점`}
        back={`/teams/${teamId}/assignments`}
        action={closed ? <Badge tone="red">마감</Badge> : <Badge tone="green">진행 중</Badge>}
      />
      <Card className="mb-4">
        <p className="whitespace-pre-wrap text-sm leading-relaxed">{a.description}</p>
        {a.type === 'CODE' && (
          <>
            <p className="mt-3 text-xs text-gray-500">
              시간 제한 {a.timeLimitMs}ms / 메모리 제한 {a.memoryLimitMb}MB
            </p>
            <div className="mt-3 space-y-2">
              {a.testCases
                .filter((t) => !t.hidden)
                .map((t, i) => (
                  <div key={t.id} className="grid grid-cols-2 gap-2 text-xs">
                    <div>
                      <p className="mb-0.5 text-gray-500">예제 입력 {i + 1}</p>
                      <pre className="rounded bg-gray-100 p-2">{t.input}</pre>
                    </div>
                    <div>
                      <p className="mb-0.5 text-gray-500">예제 출력 {i + 1}</p>
                      <pre className="rounded bg-gray-100 p-2">{t.expectedOutput}</pre>
                    </div>
                  </div>
                ))}
            </div>
          </>
        )}
      </Card>
      {isTutor ? <TutorSubmissions assignment={a} teamId={teamId} /> : <TuteeSubmit assignment={a} />}
    </>
  );
}

function TutorSubmissions({ assignment: a, teamId }: { assignment: Assignment; teamId: number }) {
  const { team } = useTeamContext();
  const q = useSubmissions(a.id);
  const tutees = team?.members.filter((m) => m.role === 'TUTEE' && m.status === 'APPROVED') ?? [];
  if (q.isPending) return <Loading />;
  if (q.isError) return <ErrorState error={q.error} />;
  return (
    <Card title={`제출 현황 ${q.data.length} / ${tutees.length}`}>
      <ul className="divide-y divide-gray-100">
        {tutees.map((t) => {
          const s = q.data.find((x) => x.userId === t.userId);
          return (
            <li key={t.userId} className="flex items-center justify-between gap-2 py-2.5 text-sm">
              <span className="font-medium">{t.name}</span>
              {s ? (
                <Link to={`/teams/${teamId}/assignments/${a.id}/submissions/${s.id}`} className="flex items-center gap-1">
                  {s.late && <Badge tone="red">지각</Badge>}
                  {s.verdict && <VerdictBadge verdict={s.verdict} />}
                  {s.graded ? <Badge tone="brand">{s.score}점</Badge> : <Badge tone="yellow">채점 필요</Badge>}
                  <span className="text-gray-400">›</span>
                </Link>
              ) : (
                <Badge>미제출</Badge>
              )}
            </li>
          );
        })}
      </ul>
    </Card>
  );
}

function TuteeSubmit({ assignment: a }: { assignment: Assignment }) {
  const mine = useMySubmissions(a.id);
  return (
    <div className="space-y-4">
      {a.type === 'CODE' ? <CodeSubmit assignment={a} lastCode={mine.data?.[0]?.code ?? null} /> : <FileSubmit assignment={a} />}
      <Card title="내 제출 기록">
        {mine.isPending && <Loading />}
        {mine.data?.length === 0 && <EmptyState title="아직 제출하지 않았습니다" />}
        <ul className="space-y-4">
          {mine.data?.map((s, i) => (
            <li key={s.id} className={i > 0 ? 'border-t border-gray-100 pt-4' : ''}>
              <div className="mb-2 flex flex-wrap items-center gap-1 text-sm">
                <span className="mr-1 text-gray-500">{formatDateTime(s.submittedAt)}</span>
                {s.late && <Badge tone="red">지각</Badge>}
                {s.graded && s.score != null && (
                  <Badge tone="brand">
                    {s.score} / {a.maxScore}점
                  </Badge>
                )}
              </div>
              {a.type === 'CODE' && (i === 0 ? <TestResults submission={s} /> : s.verdict && <VerdictBadge verdict={s.verdict} />)}
              {s.files.length > 0 && (
                <ul className="flex flex-wrap gap-2">
                  {s.files.map((f) => (
                    <li key={f.id}>
                      <a href={f.url} target="_blank" rel="noreferrer" className="text-sm text-brand-700 underline">
                        {f.name}
                      </a>
                    </li>
                  ))}
                </ul>
              )}
              {s.comment && <p className="mt-2 rounded-lg bg-gray-50 p-2 text-sm">튜터 코멘트: {s.comment}</p>}
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}

function useAfterSubmit(a: Assignment) {
  const qc = useQueryClient();
  return () => {
    qc.invalidateQueries({ queryKey: qk.mySubmissions(a.id) });
    qc.invalidateQueries({ queryKey: qk.assignment(a.id) });
    qc.invalidateQueries({ queryKey: qk.assignments(a.teamId) });
  };
}

const DRAFT_KEY = (id: number) => `tutoring.codeDraft.${id}`;

function CodeSubmit({ assignment: a, lastCode }: { assignment: Assignment; lastCode: string | null }) {
  const [code, setCode] = useState(() => localStorage.getItem(DRAFT_KEY(a.id)) ?? lastCode ?? C_TEMPLATE);
  const after = useAfterSubmit(a);
  const toast = useToast();
  useEffect(() => {
    const id = setTimeout(() => localStorage.setItem(DRAFT_KEY(a.id), code), 500);
    return () => clearTimeout(id);
  }, [a.id, code]);
  const submit = useMutation({
    mutationFn: () => assignmentApi.submitCode(a.id, code),
    onSuccess: () => {
      after();
      toast.show('제출했습니다. 채점 결과를 기다려 주세요.', 'success');
    },
    onError: (e) => toast.show(errorMessage(e), 'error'),
  });
  return (
    <Card title="코드 제출 (C)">
      <CodeEditor value={code} onChange={setCode} />
      <Button block size="lg" className="mt-3" loading={submit.isPending} disabled={!code.trim()} onClick={() => submit.mutate()}>
        {a.mySubmission ? '다시 제출' : '제출'}
      </Button>
    </Card>
  );
}

const ACCEPT = 'image/*,application/pdf';
const MAX_BYTES = 20 * 1024 * 1024;

function FileSubmit({ assignment: a }: { assignment: Assignment }) {
  const [files, setFiles] = useState<File[]>([]);
  const inputRef = useRef<HTMLInputElement>(null);
  const after = useAfterSubmit(a);
  const toast = useToast();
  const submit = useMutation({
    mutationFn: () => assignmentApi.submitFiles(a.id, files),
    onSuccess: () => {
      after();
      setFiles([]);
      toast.show('제출했습니다.', 'success');
    },
    onError: (e) => toast.show(errorMessage(e), 'error'),
  });
  const add = (list: FileList | null) => {
    if (!list) return;
    const next = Array.from(list).filter((f) => f.type.startsWith('image/') || f.type === 'application/pdf');
    if (next.some((f) => f.size > MAX_BYTES)) {
      toast.show('파일 하나는 20MB 이하만 올릴 수 있습니다.', 'error');
      return;
    }
    setFiles((prev) => [...prev, ...next].slice(0, 10));
  };
  return (
    <Card title="풀이 제출 (사진, PDF)">
      <input ref={inputRef} type="file" accept={ACCEPT} multiple hidden aria-label="풀이 파일 선택" onChange={(e) => add(e.target.files)} />
      <Button variant="secondary" block onClick={() => inputRef.current?.click()}>
        사진 찍기 또는 파일 선택
      </Button>
      {files.length > 0 && (
        <ul className="mt-3 space-y-1 text-sm">
          {files.map((f, i) => (
            <li key={i} className="flex items-center justify-between rounded-lg bg-gray-50 px-3 py-2">
              <span className="truncate">{f.name}</span>
              <button type="button" className="text-red-600" onClick={() => setFiles((p) => p.filter((_, j) => j !== i))}>
                빼기
              </button>
            </li>
          ))}
        </ul>
      )}
      <Button block size="lg" className="mt-3" disabled={!files.length} loading={submit.isPending} onClick={() => submit.mutate()}>
        {a.mySubmission ? '다시 제출' : '제출'}
      </Button>
    </Card>
  );
}
