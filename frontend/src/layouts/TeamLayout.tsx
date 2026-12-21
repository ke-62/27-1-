import clsx from 'clsx';
import { NavLink, Outlet } from 'react-router-dom';
import { ErrorState, Loading, Badge } from '@/components/ui';
import { useTeamContext } from '@/hooks/useTeamContext';
import { PROGRAM_LABEL, TRACK_LABEL } from '@/lib/programs';

const icons = {
  home: 'M3 10.5 12 3l9 7.5V21h-6v-6H9v6H3z',
  session: 'M12 6v6l4 2M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20z',
  assignment: 'M9 11l3 3 8-8M20 12v7a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h9',
  report: 'M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8zM14 2v6h6M8 13h8M8 17h8',
  team: 'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75',
};

export function TeamLayout() {
  const { teamId, team, isTutor, query } = useTeamContext();
  if (query.isPending) return <Loading />;
  if (query.isError) return <ErrorState error={query.error} onRetry={() => query.refetch()} />;
  if (!team) return null;

  if (team.myStatus !== 'APPROVED') {
    return (
      <main className="mx-auto max-w-2xl px-4 py-10 text-center">
        <h1 className="text-lg font-bold">{team.name}</h1>
        <p className="mt-2 text-gray-600">튜터가 참여 요청을 승인하면 이용할 수 있습니다.</p>
      </main>
    );
  }

  const base = `/teams/${teamId}`;
  const tabs = [
    { to: base, label: '현황', icon: icons.home, end: true },
    { to: `${base}/sessions`, label: '회차', icon: icons.session },
    { to: `${base}/assignments`, label: '과제', icon: icons.assignment },
    ...(isTutor ? [{ to: `${base}/result-report`, label: '결과보고서', icon: icons.report }] : []),
    { to: `${base}/members`, label: '팀', icon: icons.team },
  ];

  return (
    <div className="mx-auto flex max-w-5xl gap-6 lg:px-4">
      <aside className="sticky top-14 hidden h-[calc(100dvh-3.5rem)] w-56 shrink-0 py-5 lg:block">
        <div className="mb-4 px-2">
          <p className="truncate font-bold">{team.name}</p>
          <p className="text-xs text-gray-500">
            {PROGRAM_LABEL[team.program]} / {TRACK_LABEL[team.track]}
          </p>
        </div>
        <nav className="flex flex-col gap-1">
          {tabs.map((t) => (
            <NavLink
              key={t.to}
              to={t.to}
              end={t.end}
              className={({ isActive }) =>
                clsx('flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium', isActive ? 'bg-brand-50 text-brand-700' : 'text-gray-700 hover:bg-gray-100')
              }
            >
              <NavIcon d={t.icon} />
              {t.label}
            </NavLink>
          ))}
        </nav>
      </aside>

      <main className="min-w-0 flex-1 px-4 py-5 pb-28 lg:px-0 lg:pb-10">
        <div className="mb-3 flex items-center gap-2 lg:hidden">
          <p className="truncate text-sm font-semibold text-gray-700">{team.name}</p>
          <Badge tone="brand">{isTutor ? '튜터' : '튜티'}</Badge>
        </div>
        <Outlet />
      </main>

      <nav className="pb-safe fixed inset-x-0 bottom-0 z-30 border-t border-gray-200 bg-white lg:hidden">
        <div className="mx-auto grid max-w-2xl" style={{ gridTemplateColumns: `repeat(${tabs.length}, minmax(0, 1fr))` }}>
          {tabs.map((t) => (
            <NavLink
              key={t.to}
              to={t.to}
              end={t.end}
              className={({ isActive }) => clsx('flex flex-col items-center gap-0.5 py-2 text-[11px] font-medium', isActive ? 'text-brand-700' : 'text-gray-500')}
            >
              <NavIcon d={t.icon} />
              {t.label}
            </NavLink>
          ))}
        </div>
      </nav>
    </div>
  );
}

function NavIcon({ d }: { d: string }) {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={d} />
    </svg>
  );
}
