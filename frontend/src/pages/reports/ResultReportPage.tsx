import { useState } from 'react';
import { downloadFile, errorMessage } from '@/api/client';
import { reportApi } from '@/api/endpoints';
import { Button, Card, ErrorState, Loading, PageHeader } from '@/components/ui';
import { AchievementChart } from '@/components/AchievementChart';
import { useToast } from '@/components/Toast';
import { useResultReport } from '@/hooks/queries';
import { useTeamContext } from '@/hooks/useTeamContext';
import { PROGRAM_LABEL, TRACK_LABEL } from '@/lib/programs';
import { formatDate, formatMinutes, formatTime, percent } from '@/lib/format';

export function ResultReportPage() {
  const { teamId, isTutor } = useTeamContext();
  const q = useResultReport(teamId, isTutor);
  const toast = useToast();
  const [downloading, setDownloading] = useState(false);
  if (!isTutor) return <ErrorState error={new Error('결과보고서는 튜터만 볼 수 있습니다.')} />;
  if (q.isPending) return <Loading />;
  if (q.isError) return <ErrorState error={q.error} onRetry={() => q.refetch()} />;
  const r = q.data;

  const download = async () => {
    setDownloading(true);
    try {
      await downloadFile(reportApi.resultDocxPath(teamId), `결과보고서_${r.teamName}.docx`);
    } catch (e) {
      toast.show(errorMessage(e), 'error');
    } finally {
      setDownloading(false);
    }
  };

  return (
    <>
      <PageHeader
        title="결과보고서"
        subtitle={`${PROGRAM_LABEL[r.program]} / ${TRACK_LABEL[r.track]} 양식`}
        action={
          <Button size="sm" onClick={download} loading={downloading}>
            양식 파일 내려받기
          </Button>
        }
      />
      <div className="space-y-4">
        <Card title="기본 정보">
          <dl className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
            <Info k="팀명" v={r.teamName} />
            <Info k="튜터" v={r.tutorName} />
            <Info k="학습 기간" v={r.periodStart ? `${formatDate(r.periodStart)} ~ ${formatDate(r.periodEnd)}` : '-'} />
            <Info k="총 차시와 시간" v={`${r.totalSessions}차시 / ${formatMinutes(r.totalMinutes)}`} />
          </dl>
        </Card>

        <Card title="차시별 학습내용">
          <div className="-mx-4 overflow-x-auto px-4">
            <table className="w-full min-w-[560px] border-collapse text-sm">
              <thead>
                <tr className="bg-gray-50 text-left">
                  <Th>차시</Th>
                  <Th>일시</Th>
                  <Th>장소</Th>
                  <Th>운영 방법</Th>
                  <Th>주요 내용</Th>
                </tr>
              </thead>
              <tbody>
                {r.rows.map((row) => (
                  <tr key={row.sessionNumber}>
                    <Td>{row.sessionNumber}</Td>
                    <Td>
                      {formatDate(row.date)} {formatTime(row.startedAt)}~{formatTime(row.endedAt)}
                    </Td>
                    <Td>{row.place}</Td>
                    <Td>{row.mode === 'ONLINE' ? '온라인' : '오프라인'}</Td>
                    <Td>{row.topic || <span className="text-red-500">주간보고서 미작성</span>}</Td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-2 text-xs text-gray-500">표의 행은 운영한 차시 수에 맞춰 양식 파일에서 자동으로 늘어나거나 줄어듭니다.</p>
        </Card>

        <Card title="튜티별 참여도">
          <div className="-mx-4 overflow-x-auto px-4">
            <table className="w-full min-w-[420px] border-collapse text-sm">
              <thead>
                <tr className="bg-gray-50 text-left">
                  <Th>이름</Th>
                  <Th>결석</Th>
                  <Th>과제 제출률</Th>
                  <Th>평균 점수율</Th>
                </tr>
              </thead>
              <tbody>
                {r.tutees.map((t) => (
                  <tr key={t.userId}>
                    <Td>{t.name}</Td>
                    <Td>{t.absences}회</Td>
                    <Td>{percent(t.submissionRate)}</Td>
                    <Td>{percent(t.averageScoreRate)}</Td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>

        <Card title="과제별 성취도">
          <AchievementChart stats={r.assignments} />
        </Card>

        <p className="rounded-xl bg-yellow-50 p-3 text-sm text-yellow-800">
          서명, 자기평가, 우수 튜티 추천 사유처럼 본인이 직접 써야 하는 칸은 비워서 내려받습니다. 위 참여도와 성취도 자료를 근거로 작성해 주세요.
        </p>
      </div>
    </>
  );
}

function Info({ k, v }: { k: string; v: string }) {
  return (
    <div>
      <dt className="text-gray-500">{k}</dt>
      <dd className="font-semibold">{v}</dd>
    </div>
  );
}
const Th = ({ children }: { children: React.ReactNode }) => <th className="border border-gray-200 px-2 py-1.5 font-medium">{children}</th>;
const Td = ({ children }: { children: React.ReactNode }) => <td className="border border-gray-200 px-2 py-1.5">{children}</td>;
