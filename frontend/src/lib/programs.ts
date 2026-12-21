import type { ProgramCriteria, ProgramType, TrackType } from '@/api/types';

/**
 * 2026-2학기 창의나눔튜터링 공고 기준.
 * 실제 서비스에서는 GET /programs 로 서버 설정값을 받아 쓰고, 이 값은 서버 응답 전 기본값과 목 서버에서만 쓴다.
 */
export const DEFAULT_PROGRAMS: ProgramCriteria[] = [
  {
    program: 'STUDENT_LEARNING',
    label: '재학생학습역량',
    tracks: [
      { track: 'CORE', minSessions: 7, minMinutesPerSession: 90, minTotalMinutes: 630, minOfflineSessions: 6 },
      { track: 'PLUS', minSessions: 10, minMinutesPerSession: 90, minTotalMinutes: 900, minOfflineSessions: 8 },
    ],
    checklist: [
      { key: 'OT', label: 'OT 참석' },
      { key: 'MID_SURVEY', label: '중간 설문 응답' },
      { key: 'SHOWCASE', label: '성과공유회 참석' },
      { key: 'RESULT_REPORT', label: '결과보고서 제출' },
    ],
    requiresTuteeEvaluation: false,
  },
  {
    program: 'FRESHMAN_SW',
    label: '신입생SW역량',
    tracks: [
      { track: 'CORE', minSessions: 7, minMinutesPerSession: 90, minTotalMinutes: 630, minOfflineSessions: 6 },
      { track: 'PLUS', minSessions: 10, minMinutesPerSession: 90, minTotalMinutes: 900, minOfflineSessions: 8 },
    ],
    checklist: [
      { key: 'OT', label: 'OT 참석' },
      { key: 'MID_SURVEY', label: '중간 설문 응답' },
      { key: 'SHOWCASE', label: '성과공유회 참석' },
      { key: 'RESULT_REPORT', label: '결과보고서 제출' },
    ],
    requiresTuteeEvaluation: true,
  },
];

export const PROGRAM_LABEL: Record<ProgramType, string> = {
  STUDENT_LEARNING: '재학생학습역량',
  FRESHMAN_SW: '신입생SW역량',
};

export const TRACK_LABEL: Record<TrackType, string> = {
  CORE: '코어형',
  PLUS: '플러스형',
};

export function findProgram(program: ProgramType, list: ProgramCriteria[] = DEFAULT_PROGRAMS) {
  const found = list.find((p) => p.program === program);
  if (!found) throw new Error(`알 수 없는 프로그램: ${program}`);
  return found;
}

export function findTrack(program: ProgramType, track: TrackType, list: ProgramCriteria[] = DEFAULT_PROGRAMS) {
  const found = findProgram(program, list).tracks.find((t) => t.track === track);
  if (!found) throw new Error(`알 수 없는 구간: ${track}`);
  return found;
}
