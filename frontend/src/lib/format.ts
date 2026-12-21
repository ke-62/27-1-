const pad = (n: number) => String(n).padStart(2, '0');
const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'];

export function formatDate(iso: string | null | undefined): string {
  if (!iso) return '-';
  const d = new Date(iso);
  return `${d.getFullYear()}.${pad(d.getMonth() + 1)}.${pad(d.getDate())}(${WEEKDAYS[d.getDay()]})`;
}

/** 센터 주간보고서 양식의 날짜 표기: 2025. 3. 13.(목) */
export function formatFormDate(iso: string | null | undefined): string {
  if (!iso) return '-';
  const d = new Date(iso);
  return `${d.getFullYear()}. ${d.getMonth() + 1}. ${d.getDate()}.(${WEEKDAYS[d.getDay()]})`;
}

export function formatTime(iso: string | null | undefined): string {
  if (!iso) return '-';
  const d = new Date(iso);
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return '-';
  return `${formatDate(iso)} ${formatTime(iso)}`;
}

export function formatMinutes(min: number | null | undefined): string {
  if (min == null) return '-';
  const h = Math.floor(min / 60);
  const m = min % 60;
  if (h === 0) return `${m}분`;
  return m === 0 ? `${h}시간` : `${h}시간 ${m}분`;
}

export function elapsedMinutes(startIso: string, now: Date = new Date()): number {
  return Math.max(0, Math.floor((now.getTime() - new Date(startIso).getTime()) / 60000));
}

export function percent(ratio: number | null | undefined): string {
  if (ratio == null) return '-';
  return `${Math.round(ratio * 100)}%`;
}

/** datetime-local 입력값(로컬 시각) → ISO 문자열 */
export function localInputToIso(value: string): string {
  return new Date(value).toISOString();
}

export function isoToLocalInput(iso: string): string {
  const d = new Date(iso);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function placeToString(place: { building: string; detail: string } | null | undefined): string {
  if (!place) return '-';
  return [place.building, place.detail].filter(Boolean).join(' ');
}
