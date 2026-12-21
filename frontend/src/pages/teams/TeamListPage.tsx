import { Link } from 'react-router-dom';
import { Badge, EmptyState, ErrorState, LinkButton, Loading, PageHeader } from '@/components/ui';
import { useTeams } from '@/hooks/queries';
import { PROGRAM_LABEL, TRACK_LABEL } from '@/lib/programs';

export function TeamListPage() {
  const { data, isPending, isError, error, refetch } = useTeams();
  return (
    <>
      <PageHeader title="내 튜터링 팀" subtitle="한 학생이 팀마다 튜터 또는 튜티로 참여할 수 있습니다." />
      <div className="mb-5 grid grid-cols-2 gap-2">
        <LinkButton to="/teams/new">팀 개설 (튜터)</LinkButton>
        <LinkButton to="/join" variant="secondary">
          초대코드로 참여
        </LinkButton>
      </div>
      {isPending && <Loading />}
      {isError && <ErrorState error={error} onRetry={() => refetch()} />}
      {data && data.length === 0 && <EmptyState title="아직 참여한 팀이 없습니다" description="튜터라면 팀을 개설하고, 튜티라면 튜터에게 받은 초대코드를 입력하세요." />}
      <ul className="space-y-3">
        {data?.map((team) => (
          <li key={team.id}>
            <Link to={`/teams/${team.id}`} className="block rounded-2xl border border-gray-200 bg-white p-4 shadow-sm transition hover:border-brand-500">
              <div className="flex items-center justify-between gap-2">
                <p className="truncate font-bold">{team.name}</p>
                <div className="flex shrink-0 gap-1">
                  {team.myStatus === 'PENDING' && <Badge tone="yellow">승인 대기</Badge>}
                  <Badge tone={team.myRole === 'TUTOR' ? 'brand' : 'blue'}>{team.myRole === 'TUTOR' ? '튜터' : '튜티'}</Badge>
                </div>
              </div>
              <p className="mt-1 text-sm text-gray-500">
                {team.subject} / {PROGRAM_LABEL[team.program]} / {TRACK_LABEL[team.track]}
              </p>
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}
