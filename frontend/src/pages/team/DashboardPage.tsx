import { Link } from 'react-router-dom';
import clsx from 'clsx';
import { Badge, Card, ErrorState, LinkButton, Loading, PageHeader } from '@/components/ui';
import { ComplianceMetrics } from '@/components/ComplianceMetrics';
import { AchievementChart } from '@/components/AchievementChart';
import { useChecklistToggle, useDashboard, useResultReport, useSessions } from '@/hooks/queries';
import { useTeamContext } from '@/hooks/useTeamContext';
import { PROGRAM_LABEL, TRACK_LABEL } from '@/lib/programs';
import { elapsedMinutes } from '@/lib/format';
import { useToast } from '@/components/Toast';
import { errorMessage } from '@/api/client';

export function DashboardPage() {
  const { teamId, team, isTutor } = useTeamContext();
  const dashboard = useDashboard(teamId);
  const sessions = useSessions(teamId);
  const result = useResultReport(teamId, isTutor);
  const toggle = useChecklistToggle(teamId);
  const toast = useToast();

  if (dashboard.isPending) return <Loading />;
  if (dashboard.isError) return <ErrorState error={dashboard.error} onRetry={() => dashboard.refetch()} />;
  const d = dashboard.data;
  const live = sessions.data?.find((s) => s.status === 'IN_PROGRESS');
  const allMet =
    d.validSessionCount >= d.criteria.minSessions && d.totalMinutes >= d.criteria.minTotalMinutes && d.offlineCount >= d.criteria.minOfflineSessions;

  return (
    <>
      <PageHeader
        title="이수 현황"
        subtitle={`${team ? PROGRAM_LABEL[team.program] : ''} / ${TRACK_LABEL[d.track]} 기준`}
        action={allMet ? <Badge tone="green">활동 기준 충족</Badge> : undefined}
      />

      {live && (
        <Link
          to={`/teams/${teamId}/sessions/${live.id}`}
          className="mb-4 flex items-center justify-between rounded-2xl bg-brand-600 p-4 text-white shadow"
        >
          <div>
            <p className="text-sm opacity-90">진행 중인 회차</p>
            <p className="text-lg font-bold">
              {live.number}회차 / {elapsedMinutes(live.startedAt)}분 경과
            </p>
          </div>
          <span className="text-sm font-semibold">{isTutor ? '관리하기 →' : '출석하기 →'}</span>
        </Link>
      )}

      <div className="grid gap-4 md:grid-cols-2">
        <Card title="활동 기준 진행률">
          <ComplianceMetrics dashboard={d} />
        </Card>

        <Card title="이수 조건 체크리스트">
          <ul className="space-y-2">
            {d.checklist.map((item) => (
              <li key={item.key}>
                <label className={clsx('flex items-center gap-3 rounded-lg p-2', isTutor && 'cursor-pointer hover:bg-gray-50')}>
                  <input
                    type="checkbox"
                    className="h-5 w-5 accent-brand-600"
                    checked={item.done}
                    disabled={!isTutor || toggle.isPending}
                    onChange={(e) =>
                      toggle.mutate({ key: item.key, done: e.target.checked }, { onError: (err) => toast.show(errorMessage(err), 'error') })
                    }
                  />
                  <span className={item.done ? 'text-gray-500 line-through' : ''}>{item.label}</span>
                </label>
              </li>
            ))}
            <li className="flex items-center gap-3 p-2 text-sm text-gray-600">
              <span className={clsx('h-5 w-5 rounded border', d.pendingWeeklyReports.length === 0 ? 'border-green-500 bg-green-500' : 'border-gray-300')} />
              회차별 주간보고서 제출 {d.pendingWeeklyReports.length > 0 && `(미제출 ${d.pendingWeeklyReports.length}건)`}
            </li>
          </ul>
        </Card>
      </div>

      {d.alerts.length > 0 && (
        <Card title="알림" className="mt-4">
          <ul className="space-y-2">
            {d.alerts.map((a, i) => {
              const cls = clsx(
                'block rounded-lg px-3 py-2 text-sm',
                a.level === 'DANGER' && 'bg-red-50 text-red-700',
                a.level === 'WARNING' && 'bg-yellow-50 text-yellow-800',
                a.level === 'INFO' && 'bg-gray-50 text-gray-700',
              );
              return (
                <li key={i}>
                  {a.link && isTutor ? (
                    <Link to={a.link} className={cls}>
                      {a.message} →
                    </Link>
                  ) : (
                    <p className={cls}>{a.message}</p>
                  )}
                </li>
              );
            })}
          </ul>
        </Card>
      )}

      {isTutor && (
        <Card title="튜티 성취도" className="mt-4" action={<LinkButton to={`/teams/${teamId}/result-report`} variant="ghost" size="sm">결과보고서 →</LinkButton>}>
          {result.data ? <AchievementChart stats={result.data.assignments} /> : <Loading />}
        </Card>
      )}
    </>
  );
}
