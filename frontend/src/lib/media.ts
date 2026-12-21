/**
 * 현장 촬영 증빙용 미디어 유틸.
 * 갤러리나 파일 업로드 경로는 두지 않고, 카메라 또는 화면 공유 스트림에서 바로 찍은 프레임만 쓴다.
 */

export type CameraErrorKind = 'insecure' | 'unsupported' | 'denied' | 'notfound' | 'busy' | 'unknown';

export function cameraSupported() {
  return typeof navigator !== 'undefined' && !!navigator.mediaDevices?.getUserMedia;
}

export function screenCaptureSupported() {
  return typeof navigator !== 'undefined' && !!navigator.mediaDevices?.getDisplayMedia;
}

export function classifyMediaError(err: unknown): CameraErrorKind {
  if (typeof window !== 'undefined' && window.isSecureContext === false) return 'insecure';
  const name = (err as { name?: string } | null)?.name;
  switch (name) {
    case 'NotAllowedError':
    case 'SecurityError':
      return 'denied';
    case 'NotFoundError':
    case 'OverconstrainedError':
      return 'notfound';
    case 'NotReadableError':
    case 'AbortError':
      return 'busy';
    case 'TypeError':
      return 'unsupported';
    default:
      return 'unknown';
  }
}

export const MEDIA_ERROR_MESSAGE: Record<CameraErrorKind, string> = {
  insecure: 'HTTPS 주소에서만 카메라를 쓸 수 있습니다.',
  unsupported: '이 브라우저는 카메라 촬영을 지원하지 않습니다. 최신 Chrome 또는 Safari 를 사용해 주세요.',
  denied: '카메라 권한이 거부되었습니다. 브라우저 설정에서 카메라 권한을 허용해 주세요.',
  notfound: '사용할 수 있는 카메라를 찾지 못했습니다.',
  busy: '다른 앱이 카메라를 사용 중입니다. 다른 앱을 닫고 다시 시도해 주세요.',
  unknown: '카메라를 여는 중 문제가 생겼습니다. 다시 시도해 주세요.',
};

export async function openCamera(facingMode: 'user' | 'environment', deviceId?: string) {
  return navigator.mediaDevices.getUserMedia({
    audio: false,
    video: deviceId
      ? { deviceId: { exact: deviceId }, width: { ideal: 1920 }, height: { ideal: 1080 } }
      : { facingMode: { ideal: facingMode }, width: { ideal: 1920 }, height: { ideal: 1080 } },
  });
}

export function stopStream(stream: MediaStream | null | undefined) {
  stream?.getTracks().forEach((t) => t.stop());
}

/** 재생 중인 video 의 현재 프레임을 JPEG 로 만든다. 최대 변 길이를 제한해 용량을 줄인다. */
export function captureFrame(video: HTMLVideoElement, maxSide = 1920, mirror = false): Promise<Blob> {
  const w = video.videoWidth;
  const h = video.videoHeight;
  if (!w || !h) return Promise.reject(new Error('카메라 화면이 아직 준비되지 않았습니다.'));
  const scale = Math.min(1, maxSide / Math.max(w, h));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(w * scale);
  canvas.height = Math.round(h * scale);
  const ctx = canvas.getContext('2d');
  if (!ctx) return Promise.reject(new Error('캔버스를 만들 수 없습니다.'));
  if (mirror) {
    ctx.translate(canvas.width, 0);
    ctx.scale(-1, 1);
  }
  ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('사진을 만들지 못했습니다.'))), 'image/jpeg', 0.88),
  );
}

/** 화면 공유를 열어 한 장을 찍고 바로 공유를 끝낸다(온라인 회차 화상회의 캡처). */
export async function grabScreenFrame(): Promise<Blob> {
  const stream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: false });
  try {
    const video = document.createElement('video');
    video.muted = true;
    video.playsInline = true;
    video.srcObject = stream;
    await video.play();
    await new Promise((r) => requestAnimationFrame(() => r(null)));
    return await captureFrame(video, 1920);
  } finally {
    stopStream(stream);
  }
}
