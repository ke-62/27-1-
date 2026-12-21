/**
 * 목 서버에서 서버 시각 워터마크를 흉내 낸다. 실제로는 백엔드가 합성한다.
 * 캔버스를 쓸 수 없는 환경(테스트)에서는 원본을 그대로 돌려준다.
 */
export async function blobToDataUrl(blob: Blob): Promise<string> {
  const buf = new Uint8Array(await blob.arrayBuffer());
  let binary = '';
  for (let i = 0; i < buf.length; i += 0x8000) binary += String.fromCharCode(...buf.subarray(i, i + 0x8000));
  return `data:${blob.type || 'image/jpeg'};base64,${btoa(binary)}`;
}

export async function watermark(blob: Blob, lines: string[]): Promise<string> {
  try {
    if (typeof createImageBitmap !== 'function' || typeof document === 'undefined') throw new Error('no canvas');
    const bmp = await createImageBitmap(blob);
    const canvas = document.createElement('canvas');
    canvas.width = bmp.width;
    canvas.height = bmp.height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('no ctx');
    ctx.drawImage(bmp, 0, 0);
    const size = Math.max(16, Math.round(bmp.width / 36));
    const pad = Math.round(size * 0.6);
    const boxH = lines.length * size * 1.35 + pad;
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(0, bmp.height - boxH, bmp.width, boxH);
    ctx.fillStyle = '#fff';
    ctx.font = `bold ${size}px sans-serif`;
    lines.forEach((line, i) => ctx.fillText(line, pad, bmp.height - boxH + pad / 2 + size * (i + 1) * 1.2));
    return canvas.toDataURL('image/jpeg', 0.85);
  } catch {
    return blobToDataUrl(blob);
  }
}
