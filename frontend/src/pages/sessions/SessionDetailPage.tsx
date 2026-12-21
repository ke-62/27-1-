import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation } from '@tanstack/react-query';
import { sessionApi } from '@/api/endpoints';
import { errorMessage } from '@/api/client';
import type { EvidenceKind, Place, Session, SessionMode, Team } from '@/api/types';
import { Badge, Button, Card, ErrorState, LinkButton, Loading, PageHeader, Segmented } from '@/components/ui';
import { PlaceInput } from '@/components/PlaceInput';
import { useToast } from '@/components/Toast';
import { useInvalidateSession, useSession } from '@/hooks/queries';
import { useNumberParam, useTeamContext } from '@/hooks/useTeamContext';
import { useNow } from '@/hooks/useNow';
import { elapsedMinutes, formatDate, formatDateTime, formatMinutes, formatTime, placeToString } from '@/lib/format';
import { findTrack } from '@/lib/programs';
import { minTuteeAttendance } from '@/lib/compliance';
import { useAuth } from '@/features/auth/AuthContext';
import { EVIDENCE_LABEL } from '@/lib/labels';
import { SignedImage } from '@/components/SignedImage';


export function SessionDetailPage() {
  const { team, isTutor } = useTeamContext();
  const sessionId = useNumberParam('sessionId');
  const q = useSession(sessionId);
  if (q.isPending || !team) return <Loading />;
  if (q.isError) return <ErrorState error={q.error} onRetry={() => q.refetch()} />;
  const s = q.data;
  const live = s.status === 'IN_PROGRESS';

  return (
    <>
      <PageHeader
        title={`${s.number}회차`}
        subtitle={`${formatDate(s.startedAt)} ${formatTime(s.startedAt)} 시작`}
        back={`/teams/${team.id}/sessions`}
        action={live ? <Badge tone="brand">진행 중</Badge> : <Badge>종료</Badge>}
      />
      <div className="space-y-4">
        {live && isTutor && <TutorLivePanel session={s} team={team} />}
        {live && !isTutor && <TuteeAttendPanel session={s} />}
        {!live && <EndedSummary session={s} team={team} />}
        {isTutor && <PlaceCard session={s} />}
        {isTutor && <EvidenceCard session={s} />}
        <AttendanceCard session={s} team={team} />
        {!live && <ReportLinks session={s} team={team} isTutor={isTutor} />}
      </div>
    </>
  );
}

function TutorLivePanel({ session: s, team }: { session: Session; team: Team }) {
  const now = useNow(15_000);
  const invalidate = useInvalidateSession();
  const toast = useToast();
  const [confirming, setConfirming] = useState(false);
  const minutes = elapsedMinutes(s.startedAt, now);
  const min = findTrack(team.program, team.track).minMinutesPerSession;
  const end = useMutation({
    mutationFn: () => sessionApi.end(s.id),
    onSuccess: (ended) => {
      invalidate(team.id, s.id);
      if ((ended.durationMinutes ?? 0) < min) {
        toast.show(`활동 시간이 ${ended.durationMinutes}분으로 ${min}분에 못 미쳐 이수 횟수에 포함되지 않습니다.`, 'error');
      } else {
        toast.show('회차를 종료했습니다. 주간보고서 초안이 만들어졌습니다.', 'success');
      }
    },
    onError: (e) => toast.show(errorMessage(e), 'error'),
  });

  return (
    <Card>
      <p className="text-center text-sm text-gray-500">출석 코드</p>
      <p className="my-2 text-center font-mono text-5xl font-bold tracking-[0.3em]" data-testid="attendance-code">
        {s.attendanceCode}
      </p>
      <p className="text-center text-sm text-gray-500">튜티에게 이 코드를 보여 주세요. 회차가 진행 중일 때만 유효합니다.</p>
      <div className="mt-4 flex items-center justify-between rounded-xl bg-gray-50 p-3">
        <span className="text-sm text-gray-600">경과 시간</span>
        <span className={minutes < min ? 'font-bold text-gray-900' : 'font-bold text-green-700'}>
          {formatMinutes(minutes)} {minutes < min && <span className="text-xs font-normal text-gray-500">(기준 {min}분)</span>}
        </span>
      </div>
      {!confirming ? (
        <Button variant="danger" block size="lg" className="mt-4" onClick={() => setConfirming(true)}>
          회차 종료
        </Button>
      ) : (
        <div className="mt-4 space-y-2 rounded-xl border border-red-200 bg-red-50 p-3">
          <p className="text-sm text-red-700">
            {minutes < min ? `아직 ${min - minutes}분이 남았습니다. 지금 종료하면 이수 횟수에 포함되지 않습니다. ` : ''}
            회차를 종료할까요?
          </p>
          <div className="grid grid-cols-2 gap-2">
            <Button variant="secondary" onClick={() => setConfirming(false)}>
              계속 진행
            </Button>
            <Button variant="danger" loading={end.isPending} onClick={() => end.mutate()}>
              종료
            </Button>
          </div>
        </div>
      )}
    </Card>
  );
}

function TuteeAttendPanel({ session: s }: { session: Session }) {
  const { user } = useAuth();
  const invalidate = useInvalidateSession();
  const [code, setCode] = useState('');
  const attended = s.attendances.some((a) => a.userId === user?.id);
  const attend = useMutation({
    mutationFn: () => sessionApi.attend(s.id, code.trim()),
    onSuccess: () => invalidate(s.teamId, s.id),
  });
  if (attended) {
    return (
      <Card className="text-center">
        <p className="text-lg font-bold text-green-700">출석 완료</p>
        <p className="text-sm text-gray-500">{formatTime(s.attendances.find((a) => a.userId === user?.id)?.attendedAt)} 출석</p>
      </Card>
    );
  }
  return (
    <Card title="출석하기">
      <form
        className="space-y-3"
        onSubmit={(e) => {
          e.preventDefault();
          attend.mutate();
        }}
      >
        <input
          className="input text-center font-mono text-3xl tracking-[0.5em]"
          inputMode="numeric"
          maxLength={4}
          placeholder="0000"
          aria-label="출석 코드"
          value={code}
          onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
        />
        {attend.isError && <p className="field-error" role="alert">{errorMessage(attend.error)}</p>}
        <Button type="submit" block size="lg" disabled={code.length !== 4} loading={attend.isPending}>
          출석
        </Button>
      </form>
    </Card>
  );
}

function EndedSummary({ session: s, team }: { session: Session; team: Team }) {
  const min = findTrack(team.program, team.track).minMinutesPerSession;
  const short = (s.durationMinutes ?? 0) < min;
  return (
    <Card>
      <dl className="grid grid-cols-2 gap-3 text-sm">
        <div>
          <dt className="text-gray-500">시작</dt>
          <dd className="font-semibold">{formatDateTime(s.startedAt)}</dd>
        </div>
        <div>
          <dt className="text-gray-500">종료</dt>
          <dd className="font-semibold">{formatDateTime(s.endedAt)}</dd>
        </div>
        <div>
          <dt className="text-gray-500">활동 시간</dt>
          <dd className={short ? 'font-semibold text-red-600' : 'font-semibold'}>
            {formatMinutes(s.durationMinutes)} {short && `(${min}분 미만)`}
          </dd>
        </div>
        <div>
          <dt className="text-gray-500">장소</dt>
          <dd className="font-semibold">{s.mode === 'ONLINE' ? '온라인' : placeToString(s.place)}</dd>
        </div>
      </dl>
    </Card>
  );
}

function PlaceCard({ session: s }: { session: Session }) {
  const invalidate = useInvalidateSession();
  const toast = useToast();
  const [editing, setEditing] = useState(false);
  const [mode, setMode] = useState<SessionMode>(s.mode);
  const [place, setPlace] = useState<Place>(s.place ?? { building: '', detail: '' });
  const save = useMutation({
    mutationFn: () => sessionApi.updatePlace(s.id, { mode, place: mode === 'OFFLINE' ? place : null }),
    onSuccess: () => {
      invalidate(s.teamId, s.id);
      setEditing(false);
      toast.show('장소를 바꿨습니다. 보고서에는 바뀐 장소가 기록됩니다.', 'success');
    },
    onError: (e) => toast.show(errorMessage(e), 'error'),
  });
  if (s.weeklyReportStatus === 'SUBMITTED') return null;
  return (
    <Card
      title="장소"
      action={
        !editing && (
          <Button variant="ghost" size="sm" onClick={() => setEditing(true)}>
            변경
          </Button>
        )
      }
    >
      {!editing ? (
        <p className="text-sm">{s.mode === 'ONLINE' ? '온라인' : placeToString(s.place)}</p>
      ) : (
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
          {mode === 'OFFLINE' && <PlaceInput value={place} onChange={setPlace} />}
          <div className="grid grid-cols-2 gap-2">
            <Button variant="secondary" onClick={() => setEditing(false)}>
              취소
            </Button>
            <Button loading={save.isPending} disabled={mode === 'OFFLINE' && !place.building.trim()} onClick={() => save.mutate()}>
              저장
            </Button>
          </div>
        </div>
      )}
    </Card>
  );
}

function EvidenceCard({ session: s }: { session: Session }) {
  const kinds: EvidenceKind[] = ['GROUP', 'CONTENT'];
  const locked = s.weeklyReportStatus === 'SUBMITTED';
  return (
    <Card title="현장 촬영 증빙">
      <p className="mb-3 text-xs text-gray-500">두 사진이 모두 있어야 주간보고서를 완료할 수 있습니다. 서비스 안 카메라로 찍은 사진만 등록됩니다.</p>
      <div className="grid grid-cols-2 gap-3">
        {kinds.map((kind) => {
          const ev = s.evidences.find((e) => e.kind === kind);
          return (
            <div key={kind} className="overflow-hidden rounded-xl border border-gray-200">
              {ev ? (
                <SignedImage src={ev.imageUrl} alt={EVIDENCE_LABEL[kind]} className="aspect-[4/3] w-full object-cover" />
              ) : (
                <div className="flex aspect-[4/3] items-center justify-center bg-gray-100 text-sm text-gray-400">미촬영</div>
              )}
              <div className="flex items-center justify-between gap-1 p-2">
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold">{EVIDENCE_LABEL[kind]}</p>
                  {ev && <p className="text-[11px] text-gray-500">{formatDateTime(ev.capturedAt)}</p>}
                </div>
                {!locked && (
                  <LinkButton to={`capture/${kind.toLowerCase()}`} size="sm" variant={ev ? 'ghost' : 'primary'}>
                    {ev ? '다시' : '촬영'}
                  </LinkButton>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </Card>
  );
}

function AttendanceCard({ session: s, team }: { session: Session; team: Team }) {
  const tutees = team.members.filter((m) => m.role === 'TUTEE' && m.status === 'APPROVED');
  const attended = tutees.filter((t) => s.attendances.some((a) => a.userId === t.userId)).length;
  const need = minTuteeAttendance(tutees.length);
  const enough = attended >= need;
  return (
    <Card title={`출석 ${attended} / ${tutees.length}`}>
      {tutees.length > 0 && (
        <p className={`mb-2 rounded-lg px-3 py-2 text-xs ${enough ? 'bg-green-50 text-green-800' : 'bg-red-50 text-red-700'}`} role="status">
          튜티 {tutees.length}명 중 {need}명 이상 참여해야 활동으로 인정됩니다.
          {!enough && ` 지금 ${attended}명이라 ${need - attended}명이 더 필요합니다.`}
        </p>
      )}
      <ul className="divide-y divide-gray-100">
        {tutees.map((t) => {
          const a = s.attendances.find((x) => x.userId === t.userId);
          return (
            <li key={t.userId} className="flex items-center justify-between py-2 text-sm">
              <span>{t.name}</span>
              {a ? <Badge tone="green">{formatTime(a.attendedAt)} 출석</Badge> : <Badge tone={s.status === 'ENDED' ? 'red' : 'gray'}>{s.status === 'ENDED' ? '결석' : '미출석'}</Badge>}
            </li>
          );
        })}
      </ul>
    </Card>
  );
}

function ReportLinks({ session: s, team, isTutor }: { session: Session; team: Team; isTutor: boolean }) {
  return (
    <div className="grid gap-2">
      <LinkButton to={`/teams/${team.id}/sessions/${s.id}/report`} size="lg" variant={isTutor ? 'primary' : 'secondary'}>
        {isTutor ? (s.weeklyReportStatus === 'SUBMITTED' ? '주간보고서 보기' : '주간보고서 작성') : '주간보고서 보기'}
      </LinkButton>
      {isTutor && (
        <Link to={`/teams/${team.id}/assignments/new?sessionId=${s.id}`} className="text-center text-sm font-medium text-brand-700">
          이 회차에 과제 내기 →
        </Link>
      )}
    </div>
  );
}
