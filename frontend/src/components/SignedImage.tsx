import { useRef, type ImgHTMLAttributes } from 'react';
import { useQueryClient } from '@tanstack/react-query';

/**
 * 오브젝트 스토리지의 presigned URL 이미지. URL 은 유효 시간이 지나면 열리지 않으므로,
 * 불러오기에 실패하면 화면의 데이터를 한 번 다시 받아 새 URL 로 바꾼다.
 */
export function SignedImage({ src, ...rest }: ImgHTMLAttributes<HTMLImageElement> & { src: string }) {
  const qc = useQueryClient();
  const retried = useRef<string | null>(null);
  return (
    <img
      src={src}
      {...rest}
      onError={() => {
        if (retried.current === src || src.startsWith('data:') || src.startsWith('blob:')) return;
        retried.current = src;
        void qc.invalidateQueries({ refetchType: 'active' });
      }}
    />
  );
}
