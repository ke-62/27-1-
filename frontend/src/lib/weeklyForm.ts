import type { WeeklyReport } from '@/api/types';
import { formatFormDate, formatTime, placeToString } from './format';

/**
 * 창의나눔튜터링 주간 학습보고서 양식(센터 docx)의 칸 순서대로 값을 만든다.
 * 미리보기 화면과 목 서버 파일이 같이 쓰고, 백엔드의 docx 템플릿 매핑도 이 순서를 따른다.
 */
export function weeklyFormRows(r: WeeklyReport): [label: string, value: string][] {
  const time = `${formatTime(r.startedAt)}~${formatTime(r.endedAt)} (${r.durationMinutes}분)`;
  return [
    ['팀 명', r.teamName],
    ['작성자', r.author],
    ['참석자', r.attendees.join(', ') || '-'],
    ['모임날짜', formatFormDate(r.date)],
    ['시간(온라인)', r.mode === 'ONLINE' ? time : '-'],
    ['시간(오프라인)', r.mode === 'OFFLINE' ? time : '-'],
    ['차수', `${r.sessionNumber}차`],
    ['모임장소', r.mode === 'ONLINE' ? '온라인' : placeToString(r.place)],
    ['학습방식', r.learningMethod || '-'],
    ['교재 및 참고자료', r.textbook || '-'],
    ['주제 및 내용', [r.topic, r.content].filter(Boolean).join('\n') || '-'],
    ['주요 성과', r.achievements || '-'],
    ['개선점 및 건의', r.suggestions || '-'],
  ];
}
