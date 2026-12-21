import { useCallback, useEffect, useRef, useState } from 'react';
import { Button, Spinner } from './ui';
import {
  MEDIA_ERROR_MESSAGE,
  captureFrame,
  cameraSupported,
  classifyMediaError,
  openCamera,
  stopStream,
  type CameraErrorKind,
} from '@/lib/media';

interface Props {
  /** 처음 열 카메라 방향. 단체사진은 전면, 학습 내용은 후면이 편하다. */
  initialFacing?: 'user' | 'environment';
  onConfirm: (photo: Blob) => void;
  busy?: boolean;
  overlayHint?: string;
}

/**
 * 서비스 안에서 카메라를 직접 띄워 찍는 촬영기.
 * 갤러리 선택이나 파일 업로드 입력은 일부러 두지 않는다.
 */
export function CameraCapture({ initialFacing = 'environment', onConfirm, busy, overlayHint }: Props) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [facing, setFacing] = useState(initialFacing);
  const [status, setStatus] = useState<'starting' | 'live' | 'error'>('starting');
  const [error, setError] = useState<CameraErrorKind | null>(null);
  const [photo, setPhoto] = useState<{ blob: Blob; url: string } | null>(null);
  const [hasMultiple, setHasMultiple] = useState(false);

  const start = useCallback(async (mode: 'user' | 'environment') => {
    stopStream(streamRef.current);
    setStatus('starting');
    setError(null);
    if (!cameraSupported()) {
      setError(window.isSecureContext === false ? 'insecure' : 'unsupported');
      setStatus('error');
      return;
    }
    try {
      const stream = await openCamera(mode);
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play().catch(() => undefined);
      }
      setStatus('live');
      const devices = await navigator.mediaDevices.enumerateDevices?.();
      setHasMultiple((devices ?? []).filter((d) => d.kind === 'videoinput').length > 1);
    } catch (e) {
      setError(classifyMediaError(e));
      setStatus('error');
    }
  }, []);

  useEffect(() => {
    if (!photo) start(facing);
    return () => stopStream(streamRef.current);
  }, [facing, photo, start]);

  useEffect(() => () => {
    if (photo) URL.revokeObjectURL(photo.url);
  }, [photo]);

  const shoot = async () => {
    if (!videoRef.current) return;
    try {
      const blob = await captureFrame(videoRef.current, 1920, facing === 'user');
      stopStream(streamRef.current);
      setPhoto({ blob, url: URL.createObjectURL(blob) });
    } catch (e) {
      setError('unknown');
      setStatus('error');
      console.error(e);
    }
  };

  if (photo) {
    return (
      <div className="space-y-3">
        <img src={photo.url} alt="촬영한 사진 미리보기" className="w-full rounded-2xl bg-black object-contain" />
        <p className="text-xs text-gray-500">등록하면 서버 시각, 팀명, 회차가 사진에 워터마크로 기록됩니다.</p>
        <div className="grid grid-cols-2 gap-2">
          <Button variant="secondary" onClick={() => setPhoto(null)} disabled={busy}>
            다시 찍기
          </Button>
          <Button onClick={() => onConfirm(photo.blob)} loading={busy}>
            이 사진 등록
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="relative aspect-[3/4] w-full overflow-hidden rounded-2xl bg-black sm:aspect-video">
        <video
          ref={videoRef}
          className="h-full w-full object-cover"
          style={facing === 'user' ? { transform: 'scaleX(-1)' } : undefined}
          playsInline
          muted
          autoPlay
          aria-label="카메라 미리보기"
        />
        {status === 'starting' && (
          <div className="absolute inset-0 flex items-center justify-center text-white">
            <Spinner />
          </div>
        )}
        {status === 'error' && error && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 p-6 text-center text-white" role="alert">
            <p className="text-sm">{MEDIA_ERROR_MESSAGE[error]}</p>
            <Button variant="secondary" size="sm" onClick={() => start(facing)}>
              다시 시도
            </Button>
          </div>
        )}
        {status === 'live' && overlayHint && (
          <p className="absolute inset-x-0 top-0 bg-gradient-to-b from-black/60 to-transparent p-3 text-center text-sm font-medium text-white">{overlayHint}</p>
        )}
      </div>
      <div className="flex items-center justify-between">
        <span className="w-24" />
        <button
          type="button"
          onClick={shoot}
          disabled={status !== 'live'}
          aria-label="촬영"
          className="h-16 w-16 rounded-full border-4 border-brand-600 bg-white shadow disabled:opacity-40"
        />
        <div className="flex w-24 justify-end">
          {hasMultiple && (
            <Button variant="ghost" size="sm" onClick={() => setFacing((f) => (f === 'user' ? 'environment' : 'user'))}>
              카메라 전환
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
