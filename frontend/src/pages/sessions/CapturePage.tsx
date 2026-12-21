import { useState } from 'react';
import { Navigate, useNavigate, useParams } from 'react-router-dom';
import { useMutation } from '@tanstack/react-query';
import { sessionApi } from '@/api/endpoints';
import { errorMessage } from '@/api/client';
import type { EvidenceKind, EvidenceSource } from '@/api/types';
import { Button, ErrorState, Loading, PageHeader, Segmented } from '@/components/ui';
import { CameraCapture } from '@/components/CameraCapture';
import { useToast } from '@/components/Toast';
import { useInvalidateSession, useSession } from '@/hooks/queries';
import { useNumberParam, useTeamContext } from '@/hooks/useTeamContext';
import { MEDIA_ERROR_MESSAGE, classifyMediaError, grabScreenFrame, screenCaptureSupported } from '@/lib/media';
import { EVIDENCE_LABEL } from '@/lib/labels';

const GUIDE: Record<EvidenceKind, (n: number) => string> = {
  GROUP: (n) => `튜터와 튜티 모두의 얼굴이 잘리지 않게 나오도록, 손가락으로 ${n}회차를 표시해 찍어 주세요. 찍는 사람도 화면에 들어와야 합니다.`,
  CONTENT: () => '교안, 필기, 판서, 코드 화면 등 오늘 학습한 내용을 글자가 읽히도록 가까이에서 찍어 주세요.',
};

export function CapturePage() {
  const { teamId, isTutor } = useTeamContext();
  const sessionId = useNumberParam('sessionId');
  const { kind: rawKind } = useParams();
  const kind = rawKind?.toUpperCase() as EvidenceKind;
  const navigate = useNavigate();
  const toast = useToast();
  const invalidate = useInvalidateSession();
  const q = useSession(sessionId);
  const [source, setSource] = useState<EvidenceSource>('CAMERA');
  const [screenPreview, setScreenPreview] = useState<{ blob: Blob; url: string } | null>(null);
  const [screenError, setScreenError] = useState<string | null>(null);

  const upload = useMutation({
    mutationFn: ({ blob, src }: { blob: Blob; src: EvidenceSource }) => sessionApi.uploadEvidence(sessionId, kind, src, blob),
    onSuccess: () => {
      invalidate(teamId, sessionId);
      toast.show(`${EVIDENCE_LABEL[kind]}을 등록했습니다.`, 'success');
      navigate(`/teams/${teamId}/sessions/${sessionId}`, { replace: true });
    },
    onError: (e) => toast.show(errorMessage(e), 'error'),
  });

  if (kind !== 'GROUP' && kind !== 'CONTENT') return <Navigate to=".." replace />;
  if (!isTutor) return <ErrorState error={new Error('증빙 촬영은 튜터만 할 수 있습니다.')} />;
  if (q.isPending) return <Loading />;
  if (q.isError) return <ErrorState error={q.error} />;
  const s = q.data;
  const canScreen = s.mode === 'ONLINE' && screenCaptureSupported();

  const grabScreen = async () => {
    setScreenError(null);
    try {
      const blob = await grabScreenFrame();
      setScreenPreview({ blob, url: URL.createObjectURL(blob) });
    } catch (e) {
      const k = classifyMediaError(e);
      setScreenError(k === 'denied' ? '화면 공유가 취소되었습니다.' : MEDIA_ERROR_MESSAGE[k]);
    }
  };

  return (
    <>
      <PageHeader title={`${EVIDENCE_LABEL[kind]} 촬영`} subtitle={`${s.number}회차`} back={`/teams/${teamId}/sessions/${sessionId}`} />
      {canScreen && (
        <div className="mb-3">
          <Segmented<EvidenceSource>
            name="촬영 방식"
            value={source}
            onChange={setSource}
            options={[
              { value: 'CAMERA', label: '카메라' },
              { value: 'SCREEN', label: '화상회의 화면 캡처' },
            ]}
          />
        </div>
      )}
      {source === 'CAMERA' ? (
        <CameraCapture
          initialFacing={kind === 'GROUP' ? 'user' : 'environment'}
          overlayHint={GUIDE[kind](s.number)}
          busy={upload.isPending}
          onConfirm={(blob) => upload.mutate({ blob, src: 'CAMERA' })}
        />
      ) : (
        <div className="space-y-3">
          <p className="rounded-xl bg-gray-50 p-3 text-sm text-gray-600">
            화상회의 창을 공유하면 그 순간의 화면 한 장만 저장하고 공유를 바로 끝냅니다. {GUIDE[kind](s.number)}
          </p>
          {screenPreview ? (
            <>
              <img src={screenPreview.url} alt="캡처한 화면" className="w-full rounded-2xl border" />
              <div className="grid grid-cols-2 gap-2">
                <Button variant="secondary" onClick={() => setScreenPreview(null)} disabled={upload.isPending}>
                  다시 캡처
                </Button>
                <Button loading={upload.isPending} onClick={() => upload.mutate({ blob: screenPreview.blob, src: 'SCREEN' })}>
                  이 화면 등록
                </Button>
              </div>
            </>
          ) : (
            <Button block size="lg" onClick={grabScreen}>
              공유할 화면 선택
            </Button>
          )}
          {screenError && <p className="field-error">{screenError}</p>}
        </div>
      )}
    </>
  );
}
