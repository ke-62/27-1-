import type { TrackCriteria } from '@/api/types';

export interface SessionLike {
  durationMinutes: number | null;
  mode: 'OFFLINE' | 'ONLINE';
  status: 'IN_PROGRESS' | 'ENDED';
}

export interface MetricProgress {
  key: 'sessions' | 'minutes' | 'offline';
  label: string;
  current: number;
  target: number;
  unit: string;
  ratio: number; // 0~1
  met: boolean;
}

export interface ComplianceSummary {
  metrics: MetricProgress[];
  shortSessions: number; // 회당 기준 미달 회차 수
  allMet: boolean;
}

/** 종료된 회차 중 회당 최소 시간을 채운 회차만 이수 횟수로 센다. */
export function summarizeCompliance(sessions: SessionLike[], criteria: TrackCriteria): ComplianceSummary {
  const ended = sessions.filter((s) => s.status === 'ENDED' && s.durationMinutes != null);
  const valid = ended.filter((s) => (s.durationMinutes ?? 0) >= criteria.minMinutesPerSession);
  const totalMinutes = valid.reduce((sum, s) => sum + (s.durationMinutes ?? 0), 0);
  const offline = valid.filter((s) => s.mode === 'OFFLINE').length;

  const metric = (
    key: MetricProgress['key'],
    label: string,
    current: number,
    target: number,
    unit: string,
  ): MetricProgress => ({
    key,
    label,
    current,
    target,
    unit,
    ratio: target <= 0 ? 1 : Math.min(1, current / target),
    met: current >= target,
  });

  const metrics = [
    metric('sessions', '활동 횟수', valid.length, criteria.minSessions, '회'),
    metric('minutes', '총 활동 시간', totalMinutes, criteria.minTotalMinutes, '분'),
    metric('offline', '오프라인 횟수', offline, criteria.minOfflineSessions, '회'),
  ];
  return {
    metrics,
    shortSessions: ended.length - valid.length,
    allMet: metrics.every((m) => m.met),
  };
}

/**
 * 남은 주 수 안에 기준을 채울 수 있는지 예측한다.
 * 주 1회 활동을 가정하고, 남은 횟수가 남은 주보다 많으면 미달 위험으로 본다.
 */
export function predictShortfall(summary: ComplianceSummary, remainingWeeks: number): string[] {
  const warnings: string[] = [];
  const sessions = summary.metrics.find((m) => m.key === 'sessions')!;
  const offline = summary.metrics.find((m) => m.key === 'offline')!;
  const needSessions = sessions.target - sessions.current;
  const needOffline = offline.target - offline.current;
  if (needSessions > remainingWeeks) {
    warnings.push(`남은 ${remainingWeeks}주 동안 주 1회로는 활동 횟수 ${needSessions}회를 채우기 어렵습니다.`);
  }
  if (needOffline > remainingWeeks) {
    warnings.push(`남은 ${remainingWeeks}주 동안 오프라인 ${needOffline}회를 채우기 어렵습니다.`);
  }
  return warnings;
}
