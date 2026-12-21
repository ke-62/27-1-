import type { Dashboard } from '@/api/types';
import { ProgressBar } from './ui';

export function ComplianceMetrics({ dashboard }: { dashboard: Dashboard }) {
  const { criteria } = dashboard;
  const metrics = [
    { label: '활동 횟수', current: dashboard.validSessionCount, target: criteria.minSessions, unit: '회' },
    { label: '총 활동 시간', current: dashboard.totalMinutes, target: criteria.minTotalMinutes, unit: '분' },
    { label: '오프라인 횟수', current: dashboard.offlineCount, target: criteria.minOfflineSessions, unit: '회' },
  ];
  return (
    <ul className="space-y-4">
      {metrics.map((m) => {
        const met = m.current >= m.target;
        return (
          <li key={m.label}>
            <div className="mb-1 flex items-baseline justify-between text-sm">
              <span className="font-medium text-gray-700">{m.label}</span>
              <span className={met ? 'font-bold text-green-700' : 'font-bold text-gray-900'}>
                {m.current}
                <span className="font-normal text-gray-500">
                  {' '}
                  / {m.target}
                  {m.unit}
                </span>
              </span>
            </div>
            <ProgressBar ratio={m.target ? m.current / m.target : 1} tone={met ? 'green' : 'brand'} label={m.label} />
          </li>
        );
      })}
      <li className="text-xs text-gray-500">회당 {criteria.minMinutesPerSession}분 이상인 회차만 횟수와 시간에 포함됩니다.</li>
    </ul>
  );
}
