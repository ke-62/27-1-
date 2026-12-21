import { describe, expect, it } from 'vitest';
import { elapsedMinutes, formatMinutes, percent, placeToString } from './format';

describe('format', () => {
  it('분을 시간과 분으로 보여준다', () => {
    expect(formatMinutes(45)).toBe('45분');
    expect(formatMinutes(120)).toBe('2시간');
    expect(formatMinutes(95)).toBe('1시간 35분');
    expect(formatMinutes(null)).toBe('-');
  });
  it('경과 분은 내림하고 음수가 되지 않는다', () => {
    const start = new Date('2027-03-02T10:00:00Z');
    expect(elapsedMinutes(start.toISOString(), new Date('2027-03-02T11:30:59Z'))).toBe(90);
    expect(elapsedMinutes(start.toISOString(), new Date('2027-03-02T09:00:00Z'))).toBe(0);
  });
  it('기타', () => {
    expect(percent(0.756)).toBe('76%');
    expect(placeToString({ building: '대양AI센터', detail: '' })).toBe('대양AI센터');
  });
});
