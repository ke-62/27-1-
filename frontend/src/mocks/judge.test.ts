import { describe, expect, it } from 'vitest';
import { fakeJudge } from './judge';
import { seed } from './db';

const assignment = seed().assignments.find((a) => a.type === 'CODE')!;
const sub = (code: string) => ({
  id: 1, assignmentId: assignment.id, userId: 2, submittedAt: '', late: false, verdict: 'PENDING' as const,
  score: null, graded: false, files: [], code, compileMessage: null, results: [], comment: null,
});

describe('목 채점기', () => {
  it('main 이 없으면 컴파일 오류', () => {
    expect(fakeJudge(sub('int x;'), assignment).verdict).toBe('COMPILE_ERROR');
  });
  it('무한 루프는 시간 초과', () => {
    expect(fakeJudge(sub('int main(){ while (1) {} }'), assignment).verdict).toBe('TIME_LIMIT_EXCEEDED');
  });
  it('입출력이 있으면 정답이고 만점', () => {
    const r = fakeJudge(sub('#include <stdio.h>\nint main(){int a,b;scanf("%d %d",&a,&b);printf("%d\\n",a+b);}'), assignment);
    expect(r.verdict).toBe('ACCEPTED');
    expect(r.score).toBe(assignment.maxScore);
    expect(r.results.find((x) => x.hidden)?.input).toBeUndefined();
  });
});
