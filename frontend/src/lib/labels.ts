import type { EvidenceKind, Verdict } from '@/api/types';

export const EVIDENCE_LABEL: Record<EvidenceKind, string> = {
  GROUP: '단체사진',
  CONTENT: '학습 내용 사진',
};

export const VERDICT_LABEL: Record<Verdict, string> = {
  PENDING: '채점 대기',
  JUDGING: '채점 중',
  ACCEPTED: '정답',
  WRONG_ANSWER: '오답',
  COMPILE_ERROR: '컴파일 오류',
  RUNTIME_ERROR: '런타임 오류',
  TIME_LIMIT_EXCEEDED: '시간 초과',
  MEMORY_LIMIT_EXCEEDED: '메모리 초과',
  OUTPUT_LIMIT_EXCEEDED: '출력 초과',
};

export const isJudging = (v: Verdict | null | undefined) => v === 'PENDING' || v === 'JUDGING';
