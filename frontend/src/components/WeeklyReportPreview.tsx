import type { WeeklyReport } from '@/api/types';
import { PROGRAM_LABEL } from '@/lib/programs';
import { formatDate, formatMinutes, formatTime, placeToString } from '@/lib/format';
import { EVIDENCE_LABEL } from '@/lib/labels';

/** 센터 양식의 구성을 화면에서 미리 보여준다. 실제 제출 파일은 서버가 양식(docx)에 채워 만든다. */
export function WeeklyReportPreview({ report: r, teamName }: { report: WeeklyReport; teamName: string }) {
  const rows: [string, string][] = [
    ['팀명', teamName],
    ['회차', `${r.sessionNumber}회차`],
    ['일시', `${formatDate(r.date)} ${formatTime(r.startedAt)}~${formatTime(r.endedAt)} (${formatMinutes(r.durationMinutes)})`],
    ['장소', r.mode === 'ONLINE' ? '온라인' : placeToString(r.place)],
    ['운영 방법', r.mode === 'ONLINE' ? '온라인' : '오프라인'],
    ['참석자', r.attendees.join(', ') || '-'],
    ['결석자', r.absentees.join(', ') || '없음'],
    ['학습 방식', r.learningMethod || '-'],
    ['교재', r.textbook || '-'],
    ['주제', r.topic || '-'],
    ['내용', r.content || '-'],
    ['주요 성과', r.achievements || '-'],
  ];
  return (
    <article className="rounded-xl border border-gray-300 bg-white p-4 text-sm" aria-label="주간보고서 미리보기">
      <h3 className="mb-3 text-center text-base font-bold">{PROGRAM_LABEL[r.program]} 주간보고서</h3>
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
                <th className="border border-gray-300 px-2 py-1">이해도</th>
                <th className="border border-gray-300 px-2 py-1">소감</th>
              </tr>
            </thead>
            <tbody>
              {r.tuteeEvaluations.map((e) => (
                <tr key={e.userId}>
                  <td className="border border-gray-300 px-2 py-1">{e.name}</td>
                  <td className="border border-gray-300 px-2 py-1 text-center">{e.understanding ?? '미입력'}</td>
                  <td className="border border-gray-300 px-2 py-1">{e.comment || '-'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}
      <div className="mt-4 grid grid-cols-2 gap-2">
        {(['GROUP', 'CONTENT'] as const).map((k) => {
          const ev = r.evidences.find((e) => e.kind === k);
          return (
            <figure key={k} className="rounded border border-gray-300 p-1">
              {ev ? <img src={ev.imageUrl} alt={EVIDENCE_LABEL[k]} className="w-full" /> : <div className="flex aspect-[4/3] items-center justify-center bg-gray-50 text-gray-400">미촬영</div>}
              <figcaption className="mt-1 text-center text-xs text-gray-500">{EVIDENCE_LABEL[k]}</figcaption>
            </figure>
          );
        })}
      </div>
    </article>
  );
}
