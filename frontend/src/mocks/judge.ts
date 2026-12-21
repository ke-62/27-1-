import type { TestCaseResult, Verdict } from '@/api/types';
import type { DbAssignment, DbSubmission } from './db';

/**
 * 목 서버의 가짜 채점기. 브라우저에서 C 를 컴파일할 수 없으므로 코드 모양만 보고 결과를 흉내 낸다.
 * 실제 채점은 백엔드의 격리 채점 워커가 한다. 화면 개발과 결과 표시 확인용이다.
 *   - main 함수가 없으면 컴파일 오류
 *   - while(1), for(;;) 가 있으면 시간 초과
 *   - fork( 가 있으면 런타임 오류
 *   - malloc 이 반복문 안에 있는 듯하면 메모리 초과
 *   - scanf 와 printf 가 모두 있으면 정답, 아니면 오답
 */
export const JUDGE_DELAY_MS = 1200;

export function fakeJudge(sub: DbSubmission, assignment: DbAssignment): DbSubmission {
  const code = sub.code ?? '';
  const compact = code.replace(/\s+/g, '');
  if (!/\bmain\s*\(/.test(code)) {
    return {
      ...sub,
      verdict: 'COMPILE_ERROR',
      compileMessage: "undefined reference to `main'\ncollect2: error: ld returned 1 exit status",
      results: [],
      score: 0,
    };
  }
  let caseVerdict: Verdict = 'ACCEPTED';
  if (compact.includes('while(1)') || compact.includes('for(;;)')) caseVerdict = 'TIME_LIMIT_EXCEEDED';
  else if (compact.includes('fork(')) caseVerdict = 'RUNTIME_ERROR';
  else if (/(for|while)\([^)]*\)\{?[^}]*malloc/.test(compact)) caseVerdict = 'MEMORY_LIMIT_EXCEEDED';
  else if (!(code.includes('scanf') && code.includes('printf'))) caseVerdict = 'WRONG_ANSWER';

  const results: TestCaseResult[] = assignment.testCases.map((tc, i) => {
    const verdict: Verdict = caseVerdict === 'WRONG_ANSWER' && i > 0 ? 'WRONG_ANSWER' : caseVerdict;
    const base: TestCaseResult = {
      testCaseId: tc.id,
      hidden: tc.hidden,
      verdict,
      timeMs: verdict === 'TIME_LIMIT_EXCEEDED' ? assignment.timeLimitMs : 2 + i,
      memoryKb: verdict === 'MEMORY_LIMIT_EXCEEDED' ? assignment.memoryLimitMb * 1024 : 1200,
    };
    if (tc.hidden) return base;
    return {
      ...base,
      input: tc.input,
      expectedOutput: tc.expectedOutput,
      actualOutput: verdict === 'ACCEPTED' ? tc.expectedOutput : verdict === 'WRONG_ANSWER' ? '0\n' : '',
    };
  });
  const passed = results.filter((r) => r.verdict === 'ACCEPTED').length;
  const overall: Verdict = results.find((r) => r.verdict !== 'ACCEPTED')?.verdict ?? 'ACCEPTED';
  return {
    ...sub,
    verdict: overall,
    compileMessage: null,
    results,
    score: results.length ? Math.round((assignment.maxScore * passed) / results.length) : 0,
  };
}
