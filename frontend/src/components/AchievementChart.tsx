import { Bar, CartesianGrid, ComposedChart, Legend, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import type { AssignmentStat } from '@/api/types';

/** 과제별 제출률(막대)과 평균 점수율(선) */
export function AchievementChart({ stats }: { stats: AssignmentStat[] }) {
  if (!stats.length) return <p className="py-6 text-center text-sm text-gray-500">아직 과제가 없습니다.</p>;
  const data = stats.map((s, i) => ({
    name: s.sessionNumber ? `${s.sessionNumber}회차` : `과제${i + 1}`,
    title: s.title,
    제출률: Math.round(s.submissionRate * 100),
    평균점수: s.averageScoreRate == null ? null : Math.round(s.averageScoreRate * 100),
  }));
  return (
    <div className="h-64 w-full" aria-label="과제별 제출률과 평균 점수 그래프">
      <ResponsiveContainer>
        <ComposedChart data={data} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
          <XAxis dataKey="name" tick={{ fontSize: 12 }} />
          <YAxis domain={[0, 100]} tick={{ fontSize: 12 }} unit="%" />
          <Tooltip formatter={(v: number) => `${v}%`} labelFormatter={(_, p) => p?.[0]?.payload?.title ?? ''} />
          <Legend wrapperStyle={{ fontSize: 12 }} />
          <Bar dataKey="제출률" fill="#fecdd3" radius={[4, 4, 0, 0]} />
          <Line dataKey="평균점수" stroke="#c3002f" strokeWidth={2} dot={{ r: 4 }} connectNulls />
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
}
