import { useState } from 'react';
import { Badge, Button, Card, PageHeader, Segmented } from '@/components/ui';
import { useTeamContext } from '@/hooks/useTeamContext';
import { useTeamMutations } from '@/hooks/queries';
import { useToast } from '@/components/Toast';
import { errorMessage } from '@/api/client';
import { PROGRAM_LABEL, TRACK_LABEL } from '@/lib/programs';
import { formatDateTime } from '@/lib/format';
import type { TrackType } from '@/api/types';

export function MembersPage() {
  const { teamId, team, isTutor } = useTeamContext();
  const m = useTeamMutations(teamId);
  const toast = useToast();
  const [copied, setCopied] = useState(false);
  if (!team) return null;

  const approved = team.members.filter((x) => x.status === 'APPROVED');
  const pending = team.members.filter((x) => x.status === 'PENDING');
  const onError = (e: unknown) => toast.show(errorMessage(e), 'error');

  const copyInvite = async () => {
    if (!team.inviteCode) return;
    const link = `${window.location.origin}/join?code=${team.inviteCode}`;
    try {
      if (navigator.share) await navigator.share({ title: `${team.name} 초대`, text: `초대코드 ${team.inviteCode}`, url: link });
      else await navigator.clipboard.writeText(link);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      /* 사용자가 공유를 취소한 경우 */
    }
  };

  return (
    <>
      <PageHeader title="팀 정보" subtitle={`${team.subject} / ${PROGRAM_LABEL[team.program]}`} />

      {isTutor && team.inviteCode && (
        <Card title="초대코드" className="mb-4">
          <div className="flex items-center justify-between gap-3">
            <p className="font-mono text-3xl font-bold tracking-[0.3em]" data-testid="invite-code">
              {team.inviteCode}
            </p>
            <div className="flex gap-2">
              <Button variant="secondary" size="sm" onClick={copyInvite}>
                {copied ? '복사됨' : '링크 공유'}
              </Button>
              <Button variant="ghost" size="sm" loading={m.regenerateInvite.isPending} onClick={() => m.regenerateInvite.mutate(undefined, { onError })}>
                새로 발급
              </Button>
            </div>
          </div>
        </Card>
      )}

      {isTutor && pending.length > 0 && (
        <Card title={`참여 요청 ${pending.length}건`} className="mb-4">
          <ul className="divide-y divide-gray-100">
            {pending.map((p) => (
              <li key={p.membershipId} className="flex items-center justify-between py-2">
                <span>
                  {p.name} <span className="text-sm text-gray-500">{p.studentId}</span>
                </span>
                <div className="flex gap-2">
                  <Button size="sm" onClick={() => m.approve.mutate(p.membershipId, { onError })} disabled={m.approve.isPending}>
                    승인
                  </Button>
                  <Button size="sm" variant="secondary" onClick={() => m.reject.mutate(p.membershipId, { onError })} disabled={m.reject.isPending}>
                    거절
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        </Card>
      )}

      {isTutor && <CenterNumberCard current={team.centerTeamNumber} onSave={(n) => m.setCenterNumber.mutate(n, { onError, onSuccess: () => toast.show('팀 번호를 저장했습니다.', 'success') })} saving={m.setCenterNumber.isPending} />}

      <Card title={`팀원 ${approved.length}명`} className="mb-4">
        <ul className="divide-y divide-gray-100">
          {approved.map((p) => (
            <li key={p.membershipId} className="flex items-center justify-between py-2">
              <span>
                {p.name} <span className="text-sm text-gray-500">{p.studentId}</span>
              </span>
              <Badge tone={p.role === 'TUTOR' ? 'brand' : 'blue'}>{p.role === 'TUTOR' ? '튜터' : '튜티'}</Badge>
            </li>
          ))}
        </ul>
      </Card>

      <Card title="목표 구간">
        {isTutor ? (
          <Segmented<TrackType>
            name="목표 구간"
            value={team.track}
            onChange={(t) => t !== team.track && m.changeTrack.mutate(t, { onError, onSuccess: () => toast.show('목표 구간을 바꿨습니다.', 'success') })}
            options={[
              { value: 'CORE', label: TRACK_LABEL.CORE },
              { value: 'PLUS', label: TRACK_LABEL.PLUS },
            ]}
          />
        ) : (
          <p>{TRACK_LABEL[team.track]}</p>
        )}
        <h3 className="mb-2 mt-4 text-sm font-semibold text-gray-700">변경 이력</h3>
        <ul className="space-y-1 text-sm text-gray-600">
          {team.trackHistory.map((h, i) => (
            <li key={i}>
              {formatDateTime(h.changedAt)}: {h.from ? `${TRACK_LABEL[h.from]} → ` : '개설 시 '}
              {TRACK_LABEL[h.to]}
            </li>
          ))}
        </ul>
      </Card>
    </>
  );
}

function CenterNumberCard({ current, onSave, saving }: { current: number | null; onSave: (n: number | null) => void; saving: boolean }) {
  const [value, setValue] = useState(current?.toString() ?? '');
  const valid = /^([1-9]\d*)?$/.test(value.trim());
  return (
    <Card title="센터 팀 번호" className="mb-4">
      <p className="mb-2 text-xs text-gray-500">선발 결과 공지 표의 순번입니다. 주간보고서 파일명이 팀번호[팀명]N회차로 만들어집니다.</p>
      <div className="flex gap-2">
        <label htmlFor="centerTeamNumber" className="sr-only">
          센터 팀 번호
        </label>
        <input id="centerTeamNumber" className="input" inputMode="numeric" value={value} onChange={(e) => setValue(e.target.value)} />
        <Button size="sm" disabled={!valid} loading={saving} onClick={() => onSave(value.trim() ? Number(value.trim()) : null)}>
          저장
        </Button>
      </div>
      {!valid && <p className="field-error">숫자만 입력해 주세요.</p>}
    </Card>
  );
}
