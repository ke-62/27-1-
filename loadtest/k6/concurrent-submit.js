// 마감 직전 여러 튜티가 동시에 C 코드를 제출하는 상황을 재현한다(dev 서버 대상).
//   k6 run -e BASE_URL=https://dev.example.com -e ASSIGNMENT_ID=2 \
//          -e LOGIN_IDS=loadtee01,loadtee02,... -e PASSWORD=... -e VUS=30 loadtest/k6/concurrent-submit.js
// 계정은 dev 서버에 부하 테스트용으로 만든 튜티 계정을 쓰고, 운영 서버에는 돌리지 않는다.
// 결과의 judge_wait(제출부터 채점 완료까지)와 Grafana 의 채점 큐 길이를 보고 채점 워커 수(JUDGE_CONCURRENCY)를 정한다.
import http from 'k6/http';
import { check, sleep } from 'k6';
import { Trend, Rate } from 'k6/metrics';
import exec from 'k6/execution';

const BASE = `${__ENV.BASE_URL}/api`;
const ASSIGNMENT_ID = __ENV.ASSIGNMENT_ID;
const LOGIN_IDS = (__ENV.LOGIN_IDS || '').split(',').filter(Boolean);
const VUS = Number(__ENV.VUS || LOGIN_IDS.length || 10);

const judgeWait = new Trend('judge_wait', true);
const judgeTimeout = new Rate('judge_timeout');

export const options = {
  scenarios: {
    // 모든 사용자가 거의 같은 순간에 한 번씩 제출
    deadline_rush: { executor: 'per-vu-iterations', vus: VUS, iterations: 1, maxDuration: '5m' },
  },
  thresholds: {
    // 성과 목표: 제출 1건 평균 채점 시간 30초 이내
    judge_wait: ['avg<30000'],
    judge_timeout: ['rate<0.01'],
    http_req_failed: ['rate<0.01'],
  },
};

const CODE = `#include <stdio.h>
int main(void) {
    int a, b;
    scanf("%d %d", &a, &b);
    printf("%d\\n", a + b);
    return 0;
}
`;

export function setup() {
  if (!ASSIGNMENT_ID || LOGIN_IDS.length < VUS) {
    throw new Error('ASSIGNMENT_ID 와 VUS 이상의 LOGIN_IDS 가 필요합니다.');
  }
  // 로그인은 측정에서 빼기 위해 미리 해 둔다.
  return LOGIN_IDS.slice(0, VUS).map((loginId) => {
    const res = http.post(`${BASE}/auth/login`, JSON.stringify({ loginId, password: __ENV.PASSWORD }), {
      headers: { 'Content-Type': 'application/json' },
    });
    check(res, { 'login 200': (r) => r.status === 200 });
    return res.json('accessToken');
  });
}

export default function (tokens) {
  const headers = { Authorization: `Bearer ${tokens[exec.vu.idInTest - 1]}`, 'Content-Type': 'application/json' };
  const start = Date.now();
  const res = http.post(`${BASE}/assignments/${ASSIGNMENT_ID}/submissions/code`, JSON.stringify({ language: 'C', code: CODE }), {
    headers,
  });
  if (!check(res, { 'submit 2xx': (r) => r.status >= 200 && r.status < 300 })) return;
  const id = res.json('id');

  // 채점이 끝날 때까지 프론트엔드와 같은 간격(1.5초)으로 확인, 최대 2분
  while (Date.now() - start < 120000) {
    sleep(1.5);
    const verdict = http.get(`${BASE}/submissions/${id}`, { headers, tags: { name: 'poll' } }).json('verdict');
    if (verdict !== 'PENDING' && verdict !== 'JUDGING') {
      judgeWait.add(Date.now() - start);
      judgeTimeout.add(false);
      check(verdict, { accepted: (v) => v === 'ACCEPTED' });
      return;
    }
  }
  judgeTimeout.add(true);
}
