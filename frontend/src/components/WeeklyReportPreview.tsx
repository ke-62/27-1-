import type { WeeklyReport } from '@/api/types';
import { PROGRAM_LABEL } from '@/lib/programs';
import { weeklyFormRows } from '@/lib/weeklyForm';
import { EVIDENCE_LABEL } from '@/lib/labels';
import { SignedImage } from '@/components/SignedImage';

/** 센터 양식의 구성을 화면에서 미리 보여준다. 실제 제출 파일은 서버가 양식(docx)에 채워 만든다. */
export function WeeklyReportPreview({ report: r }: { report: WeeklyReport }) {
  const rows = weeklyFormRows(r);
  return (
    <article className="rounded-xl border border-gray-300 bg-white p-4 text-sm" aria-label="주간보고서 미리보기">
      <h3 className="mb-1 text-center text-base font-bold">창의나눔튜터링 주간 학습보고서</h3>
      <p className="mb-3 text-center text-xs text-gray-500">{PROGRAM_LABEL[r.program]}</p>
      <table className="w-full border-collapse">
        <tbody>
          {rows.map(([k, v]) => (
            <tr key={k}>
              <th className="w-24 border border-gray-300 bg-gray-50 px-2 py-1.5 text-left font-medium">{k}</th>
              <td className="whitespace-pre-wrap border border-gray-300 px-2 py-1.5">{v}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {r.tuteeEvaluations.length > 0 && (
        <>
          <h4 className="mb-1 mt-4 font-semibold">튜티별 활동평가</h4>
          <table className="w-full border-collapse">
            <thead>
              <tr className="bg-gray-50">
                <th className="border border-gray-300 px-2 py-1">이름</th>
                <th className="border border-gray-300 px-2 py-1">활동평가</th>
              </tr>
            </thead>
            <tbody>
              {r.tuteeEvaluations.map((e) => (
                <tr key={e.userId}>
                  <td className="border border-gray-300 px-2 py-1">{e.name}</td>
                  <td className="whitespace-pre-wrap border border-gray-300 px-2 py-1">{e.text || '-'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}
      <h4 className="mb-1 mt-4 font-semibold">증빙 활동사진</h4>
      <div className="grid grid-cols-2 gap-2">
        {(['GROUP', 'CONTENT'] as const).map((k) => {
          const ev = r.evidences.find((e) => e.kind === k);
          return (
            <figure key={k} className="rounded border border-gray-300 p-1">
              {ev ? <SignedImage src={ev.imageUrl} alt={EVIDENCE_LABEL[k]} className="w-full" /> : <div className="flex aspect-[4/3] items-center justify-center bg-gray-50 text-gray-400">미촬영</div>}
              <figcaption className="mt-1 text-center text-xs text-gray-500">{EVIDENCE_LABEL[k]}</figcaption>
            </figure>
          );
        })}
      </div>
    </article>
  );
}
