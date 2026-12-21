import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useMutation } from '@tanstack/react-query';
import { sessionApi } from '@/api/endpoints';
import { errorMessage } from '@/api/client';
import type { Place, Session, SessionMode } from '@/api/types';
import { Badge, Button, Card, EmptyState, ErrorState, Loading, PageHeader, Segmented } from '@/components/ui';
import { PlaceInput } from '@/components/PlaceInput';
import { useInvalidateSession, useSessions, useFavorites } from '@/hooks/queries';
import { useTeamContext } from '@/hooks/useTeamContext';
import { formatDate, formatMinutes, formatTime, placeToString } from '@/lib/format';
import { findTrack } from '@/lib/programs';

export function SessionListPage() {
  const { teamId, team, isTutor } = useTeamContext();
  const sessions = useSessions(teamId);
  const live = sessions.data?.find((s) => s.status === 'IN_PROGRESS');
  const minMinutes = team ? findTrack(team.program, team.track).minMinutesPerSession : 90;

  return (
    <>
      <PageHeader title="회차 기록" subtitle="회차를 시작하고 종료하면 활동 시간과 출석이 기록됩니다." />
      {isTutor && !live && sessions.data && <StartSessionCard teamId={teamId} />}
      {live && (
        <Link to={`${live.id}`} className="mb-4 block rounded-2xl bg-brand-600 p-4 text-white shadow">
          <p className="text-sm opacity-90">진행 중</p>
          <p className="text-lg font-bold">{live.number}회차로 이동 →</p>
        </Link>
      )}
      {sessions.isPending && <Loading />}
      {sessions.isError && <ErrorState error={sessions.error} onRetry={() => sessions.refetch()} />}
      {sessions.data?.length === 0 && <EmptyState title="아직 기록된 회차가 없습니다" />}
      <ul className="space-y-3">
        {sessions.data?.map((s) => <SessionRow key={s.id} session={s} minMinutes={minMinutes} />)}
      </ul>
    </>
  );
}

function SessionRow({ session: s, minMinutes }: { session: Session; minMinutes: number }) {
  const short = s.status === 'ENDED' && (s.durationMinutes ?? 0) < minMinutes;
  return (
    <li>
      <Link to={`${s.id}`} className="block rounded-2xl border border-gray-200 bg-white p-4 shadow-sm hover:border-brand-500">
        <div className="flex items-center justify-between gap-2">
          <p className="font-bold">{s.number}회차</p>
          <div className="flex gap-1">
            <Badge tone={s.mode === 'OFFLINE' ? 'gray' : 'blue'}>{s.mode === 'OFFLINE' ? '오프라인' : '온라인'}</Badge>
            {s.status === 'IN_PROGRESS' && <Badge tone="brand">진행 중</Badge>}
            {short && <Badge tone="red">{minMinutes}분 미만</Badge>}
            {s.status === 'ENDED' && (
              <Badge tone={s.weeklyReportStatus === 'SUBMITTED' ? 'green' : 'yellow'}>
                {s.weeklyReportStatus === 'SUBMITTED' ? '보고서 제출' : '보고서 미제출'}
              </Badge>
            )}
          </div>
        </div>
        <p className="mt-1 text-sm text-gray-500">
          {formatDate(s.startedAt)} {formatTime(s.startedAt)}~{s.endedAt ? formatTime(s.endedAt) : ''} / {formatMinutes(s.durationMinutes)} /{' '}
          {s.mode === 'ONLINE' ? '온라인' : placeToString(s.place)} / 출석 {s.attendances.length}명
        </p>
      </Link>
    </li>
  );
}

function StartSessionCard({ teamId }: { teamId: number }) {
  const navigate = useNavigate();
  const invalidate = useInvalidateSession();
  const { data: favorites } = useFavorites();
  const [mode, setMode] = useState<SessionMode>('OFFLINE');
  const [place, setPlace] = useState<Place | null>(null);
  const current = place ?? (favorites?.[0] ? { building: favorites[0].building, detail: favorites[0].detail } : { building: '', detail: '' });
  const start = useMutation({
    mutationFn: () => sessionApi.start(teamId, { mode, place: mode === 'OFFLINE' ? current : null }),
    onSuccess: (s) => {
      invalidate(teamId);
      navigate(`${s.id}`);
    },
  });
  const invalid = mode === 'OFFLINE' && !current.building.trim();
  return (
    <Card title="새 회차 시작" className="mb-4">
      <div className="space-y-3">
        <Segmented<SessionMode>
          name="운영 방법"
          value={mode}
          onChange={setMode}
          options={[
            { value: 'OFFLINE', label: '오프라인' },
            { value: 'ONLINE', label: '온라인' },
          ]}
        />
        {mode === 'OFFLINE' && <PlaceInput value={current} onChange={setPlace} />}
        <p className="text-xs text-gray-500">장소는 진행 중이나 종료 후에도 실제 활동한 곳으로 바꿀 수 있습니다.</p>
        {start.isError && <p className="field-error">{errorMessage(start.error)}</p>}
        <Button block size="lg" onClick={() => start.mutate()} loading={start.isPending} disabled={invalid}>
          회차 시작
        </Button>
      </div>
    </Card>
  );
}
