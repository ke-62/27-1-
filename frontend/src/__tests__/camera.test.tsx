import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CameraCapture } from '@/components/CameraCapture';

function mockMedia(getUserMedia: () => Promise<MediaStream>) {
  Object.defineProperty(navigator, 'mediaDevices', {
    configurable: true,
    value: { getUserMedia: vi.fn(getUserMedia), enumerateDevices: vi.fn(async () => [{ kind: 'videoinput' }]) },
  });
}

describe('CameraCapture', () => {
  afterEach(() => {
    Object.defineProperty(navigator, 'mediaDevices', { configurable: true, value: undefined });
    vi.restoreAllMocks();
  });

  it('갤러리나 파일 업로드 입력을 두지 않는다', async () => {
    const stop = vi.fn();
    mockMedia(async () => ({ getTracks: () => [{ stop }] }) as unknown as MediaStream);
    vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue();
    const { container } = render(<CameraCapture onConfirm={() => {}} />);
    await waitFor(() => expect(screen.getByRole('button', { name: '촬영' })).toBeEnabled());
    expect(container.querySelector('input[type="file"]')).toBeNull();
  });

  it('권한이 거부되면 안내 문구를 보여준다', async () => {
    mockMedia(async () => {
      throw Object.assign(new Error('denied'), { name: 'NotAllowedError' });
    });
    render(<CameraCapture onConfirm={() => {}} />);
    expect(await screen.findByRole('alert')).toHaveTextContent('카메라 권한이 거부되었습니다');
  });

  it('찍은 사진을 확인한 뒤 등록한다', async () => {
    mockMedia(async () => ({ getTracks: () => [{ stop() {} }] }) as unknown as MediaStream);
    vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue();
    Object.defineProperty(HTMLVideoElement.prototype, 'videoWidth', { configurable: true, get: () => 640 });
    Object.defineProperty(HTMLVideoElement.prototype, 'videoHeight', { configurable: true, get: () => 480 });
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({ drawImage() {}, translate() {}, scale() {} } as unknown as CanvasRenderingContext2D);
    vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation(function (cb) {
      cb(new Blob(['x'], { type: 'image/jpeg' }));
    });
    URL.createObjectURL = vi.fn(() => 'blob:photo');
    URL.revokeObjectURL = vi.fn();
    const onConfirm = vi.fn();
    const user = userEvent.setup();
    render(<CameraCapture onConfirm={onConfirm} />);
    await waitFor(() => expect(screen.getByRole('button', { name: '촬영' })).toBeEnabled());
    await user.click(screen.getByRole('button', { name: '촬영' }));
    expect(await screen.findByAltText('촬영한 사진 미리보기')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: '이 사진 등록' }));
    expect(onConfirm).toHaveBeenCalledWith(expect.any(Blob));
  });
});
