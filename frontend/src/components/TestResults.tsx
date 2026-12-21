import type { Submission } from '@/api/types';
import { VerdictBadge } from './VerdictBadge';
import { VERDICT_LABEL, isJudging } from '@/lib/labels';
import { Spinner } from './ui';

export function TestResults({ submission: s }: { submission: Submission }) {
  if (isJudging(s.verdict)) {
    return (
      <div className="flex items-center gap-2 rounded-xl bg-blue-50 p-3 text-sm text-blue-800" role="status">
        <Spinner className="h-4 w-4" /> {VERDICT_LABEL[s.verdict!]}... 격리된 채점 서버에서 테스트케이스를 실행하고 있습니다.
      </div>
    );
  }
  if (s.verdict === 'COMPILE_ERROR') {
    return (
      <div className="space-y-2">
        <VerdictBadge verdict="COMPILE_ERROR" />
        <pre className="overflow-x-auto rounded-xl bg-gray-900 p-3 text-xs text-yellow-200">{s.compileMessage}</pre>
      </div>
    );
  }
  if (!s.results.length) return null;
  const passed = s.results.filter((r) => r.verdict === 'ACCEPTED').length;
  return (
    <div className="space-y-2">
      <p className="text-sm font-semibold">
        {passed} / {s.results.length} 통과
      </p>
      <ul className="space-y-2">
        {s.results.map((r, i) => (
          <li key={r.testCaseId} className="rounded-xl border border-gray-200 p-3">
            <div className="flex items-center justify-between text-sm">
              <span className="font-medium">
                테스트 {i + 1} {r.hidden && <span className="text-xs text-gray-500">(숨김)</span>}
              </span>
              <span className="flex items-center gap-2 text-xs text-gray-500">
                {r.timeMs != null && `${r.timeMs}ms`}
                <VerdictBadge verdict={r.verdict} />
              </span>
            </div>
            {!r.hidden && r.verdict !== 'ACCEPTED' && (
              <div className="mt-2 grid gap-2 text-xs sm:grid-cols-3">
                <IO label="입력" text={r.input} />
                <IO label="기대 출력" text={r.expectedOutput} />
                <IO label="내 출력" text={r.actualOutput} />
              </div>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

function IO({ label, text }: { label: string; text?: string }) {
  return (
    <div>
      <p className="mb-0.5 text-gray-500">{label}</p>
      <pre className="min-h-[2rem] overflow-x-auto rounded bg-gray-100 p-2">{text ?? ''}</pre>
    </div>
  );
}
