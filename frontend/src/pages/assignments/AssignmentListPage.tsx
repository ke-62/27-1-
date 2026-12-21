import { Link } from 'react-router-dom';
import { Badge, EmptyState, ErrorState, LinkButton, Loading, PageHeader } from '@/components/ui';
import { VerdictBadge } from '@/components/VerdictBadge';
import { useAssignments } from '@/hooks/queries';
import { useTeamContext } from '@/hooks/useTeamContext';
import { formatDateTime } from '@/lib/format';
import type { Assignment } from '@/api/types';

export function AssignmentListPage() {
  const { teamId, team, isTutor } = useTeamContext();
  const q = useAssignments(teamId);
  const tuteeCount = team?.members.filter((m) => m.role === 'TUTEE' && m.status === 'APPROVED').length ?? 0;
  return (
    <>
      <PageHeader
        title="과제"
        subtitle={isTutor ? '회차별 과제를 내고 채점합니다.' : '손풀이는 사진이나 PDF로, C언어 과제는 코드로 제출합니다.'}
        action={isTutor && <LinkButton to="new" size="sm">과제 출제</LinkButton>}
      />
      {q.isPending && <Loading />}
      {q.isError && <ErrorState error={q.error} onRetry={() => q.refetch()} />}
      {q.data?.length === 0 && <EmptyState title="아직 과제가 없습니다" />}
      <ul className="space-y-3">
        {q.data?.map((a) => (
          <li key={a.id}>
            <Link to={`${a.id}`} className="block rounded-2xl border border-gray-200 bg-white p-4 shadow-sm hover:border-brand-500">
              <div className="flex items-center justify-between gap-2">
                <p className="truncate font-bold">{a.title}</p>
                <Badge tone={a.type === 'CODE' ? 'blue' : 'gray'}>{a.type === 'CODE' ? 'C언어 자동채점' : '손풀이, PDF'}</Badge>
              </div>
              <p className="mt-1 text-sm text-gray-500">
                {a.sessionNumber ? `${a.sessionNumber}회차 / ` : ''}마감 {formatDateTime(a.dueAt)}
                {new Date(a.dueAt) < new Date() && ' (마감됨)'}
              </p>
              <div className="mt-2 flex gap-1">{isTutor ? <Badge>제출 {a.submissionCount ?? 0} / {tuteeCount}</Badge> : <MyStatus a={a} />}</div>
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}

function MyStatus({ a }: { a: Assignment }) {
  const s = a.mySubmission;
  if (!s) return <Badge tone={new Date(a.dueAt) < new Date() ? 'red' : 'yellow'}>미제출</Badge>;
  return (
    <>
      <Badge tone="green">제출함</Badge>
      {s.late && <Badge tone="red">지각</Badge>}
      {s.verdict && <VerdictBadge verdict={s.verdict} />}
      {s.graded && s.score != null && (
        <Badge tone="brand">
          {s.score} / {a.maxScore}점
        </Badge>
      )}
    </>
  );
}
