import { http, HttpResponse, delay, type PathParams } from 'msw';
import type {
  Assignment,
  ChecklistKey,
  CreateAssignmentRequest,
  CreateTeamRequest,
  Dashboard,
  DashboardAlert,
  EvaluationSource,
  EvidenceKind,
  EvidenceSource,
  GradeRequest,
  LoginRequest,
  Place,
  PortalVerifyRequest,
  ResultReport,
  Session,
  SignupRequest,
  StartSessionRequest,
  Submission,
  Team,
  TrackType,
  UpdatePlaceRequest,
  WeeklyReport,
  WeeklyReportInput,
} from '@/api/types';
import { DEFAULT_PROGRAMS, PROGRAM_LABEL, findProgram, findTrack } from '@/lib/programs';
import { summarizeCompliance } from '@/lib/compliance';
import { weeklyReportFileName } from '@/lib/reportFile';
import { weeklyFormRows } from '@/lib/weeklyForm';
import { formatDate, formatTime, placeToString } from '@/lib/format';
import { getDb, nextId, saveDb, type DbAssignment, type DbSession, type DbSubmission, type DbTeam } from './db';
import { JUDGE_DELAY_MS, fakeJudge } from './judge';
import { blobToDataUrl, watermark } from './watermark';

const API = '*/api';

/* ------------------------------------------------------------------ helpers */

function fail(status: number, code: string, message: string) {
  return HttpResponse.json({ status, code, message }, { status });
}

/** 목 토큰: 액세스 mock-token-{id}, 만료된 액세스 mock-token-{id}-expired, 재발급 mock-refresh-{id} */
function currentUserId(request: Request): number | null {
  const auth = request.headers.get('Authorization') ?? '';
  const m = /^Bearer mock-token-(\d+)$/.exec(auth);
  return m ? Number(m[1]) : null;
}

function issueTokens(userId: number) {
  return { accessToken: `mock-token-${userId}`, refreshToken: `mock-refresh-${userId}` };
}

class MockError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
  ) {
    super(message);
  }
}

/** 인증이 필요한 핸들러를 감싼다. */
function authed<P extends Record<string, string>>(
  fn: (ctx: { request: Request; params: P; userId: number }) => Promise<Response> | Response,
) {
  return async ({ request, params: raw }: { request: Request; params: PathParams }) => {
    const params = raw as unknown as P;
    await delay(150);
    const userId = currentUserId(request);
    if (!userId || !getDb().users.some((u) => u.id === userId)) {
      return fail(401, 'UNAUTHORIZED', '로그인이 필요합니다.');
    }
    try {
      const res = await fn({ request, params, userId });
      saveDb();
      return res;
    } catch (e) {
      if (e instanceof MockError) return fail(e.status, e.code, e.message);
      throw e;
    }
  };
}

function membership(teamId: number, userId: number) {
  return getDb().memberships.find((m) => m.teamId === teamId && m.userId === userId);
}

function requireMember(teamId: number, userId: number) {
  const m = membership(teamId, userId);
  if (!m || m.status !== 'APPROVED') throw new MockError(403, 'FORBIDDEN', '이 팀의 멤버가 아닙니다.');
  return m;
}

function requireTutor(teamId: number, userId: number) {
  const m = requireMember(teamId, userId);
  if (m.role !== 'TUTOR') throw new MockError(403, 'FORBIDDEN', '튜터만 할 수 있습니다.');
  return m;
}

function findTeam(teamId: number) {
  const t = getDb().teams.find((x) => x.id === teamId);
  if (!t) throw new MockError(404, 'NOT_FOUND', '팀을 찾을 수 없습니다.');
  return t;
}

function findSession(sessionId: number) {
  const s = getDb().sessions.find((x) => x.id === sessionId);
  if (!s) throw new MockError(404, 'NOT_FOUND', '회차를 찾을 수 없습니다.');
  return s;
}

function findAssignment(id: number) {
  const a = getDb().assignments.find((x) => x.id === id);
  if (!a) throw new MockError(404, 'NOT_FOUND', '과제를 찾을 수 없습니다.');
  return a;
}

function userName(id: number) {
  return getDb().users.find((u) => u.id === id)?.name ?? '알 수 없음';
}

function approvedTutees(teamId: number) {
  return getDb().memberships.filter((m) => m.teamId === teamId && m.role === 'TUTEE' && m.status === 'APPROVED');
}

function inviteCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  return Array.from({ length: 6 }, () => chars[Math.floor(Math.random() * chars.length)]).join('');
}

function attendanceCode() {
  return String(Math.floor(1000 + Math.random() * 9000));
}

/* --------------------------------------------------------------- view models */

function teamView(team: DbTeam, userId: number): Team {
  const db = getDb();
  const mine = membership(team.id, userId)!;
  const members = db.memberships
    .filter((m) => m.teamId === team.id && (mine.role === 'TUTOR' || m.status === 'APPROVED'))
    .map((m) => {
      const u = db.users.find((x) => x.id === m.userId)!;
      return { membershipId: m.id, userId: u.id, name: u.name, studentId: u.studentId, role: m.role, status: m.status };
    });
  return {
    id: team.id,
    name: team.name,
    subject: team.subject,
    program: team.program,
    track: team.track,
    inviteCode: mine.role === 'TUTOR' ? team.inviteCode : undefined,
    centerTeamNumber: team.centerTeamNumber,
    myRole: mine.role,
    myStatus: mine.status,
    members,
    trackHistory: team.trackHistory,
    createdAt: team.createdAt,
  };
}

function weeklyStatus(sessionId: number): Session['weeklyReportStatus'] {
  return getDb().weekly.find((w) => w.sessionId === sessionId)?.status ?? 'NONE';
}

function sessionView(s: DbSession, userId: number): Session {
  const isTutor = membership(s.teamId, userId)?.role === 'TUTOR';
  return {
    id: s.id,
    teamId: s.teamId,
    number: s.number,
    status: s.status,
    mode: s.mode,
    place: s.place,
    startedAt: s.startedAt,
    endedAt: s.endedAt,
    durationMinutes: s.durationMinutes,
    attendanceCode: isTutor && s.status === 'IN_PROGRESS' ? s.attendanceCode : undefined,
    attendances: s.attendeeIds.map((id) => ({ userId: id, name: userName(id), attendedAt: s.attendedAt[id] ?? s.startedAt })),
    evidences: s.evidences,
    weeklyReportStatus: weeklyStatus(s.id),
  };
}

function evaluationSource(a: DbAssignment, userId: number): EvaluationSource {
  const sub = latestSubmission(a.id, userId);
  const settled = sub ? settle(sub) : undefined;
  const base = {
    assignmentId: a.id,
    title: a.title,
    type: a.type,
    submitted: Boolean(settled),
    score: settled?.score ?? null,
    maxScore: a.maxScore,
    comment: settled?.comment ?? null,
  };
  if (a.type !== 'CODE' || !settled || settled.results.length === 0) return base;
  return { ...base, passed: settled.results.filter((r) => r.verdict === 'ACCEPTED').length, total: settled.results.length };
}

/** 과제 결과로 활동평가 초안 문장을 만든다. 백엔드도 같은 규칙으로 만든다. */
function draftEvaluation(sources: EvaluationSource[]): string {
  return sources
    .map((src) => {
      if (!src.submitted) return `${src.title}: 미제출`;
      const parts = [src.score !== null ? `${src.score}/${src.maxScore}점` : '채점 전'];
      if (src.total) parts.push(`테스트 ${src.total}개 중 ${src.passed}개 통과`);
      return `${src.title}: ${parts.join(', ')}${src.comment ? `. ${src.comment}` : ''}`;
    })
    .join('\n');
}

function weeklyView(s: DbSession): WeeklyReport {
  const db = getDb();
  const team = findTeam(s.teamId);
  const w = db.weekly.find((x) => x.sessionId === s.id);
  const tutees = approvedTutees(s.teamId);
  const sessionAssignments = db.assignments.filter((a) => a.sessionId === s.id);
  const evaluations = tutees.map((m) => {
    const sources = sessionAssignments.map((a) => evaluationSource(a, m.userId));
    const edited = db.evaluations.find((x) => x.sessionId === s.id && x.userId === m.userId);
    return {
      userId: m.userId,
      name: userName(m.userId),
      sources,
      text: edited?.text ?? draftEvaluation(sources),
      editedByTutor: Boolean(edited),
    };
  });
  const tutor = db.memberships.find((m) => m.teamId === s.teamId && m.role === 'TUTOR')!;
  return {
    sessionId: s.id,
    teamId: s.teamId,
    program: team.program,
    sessionNumber: s.number,
    teamNumber: team.centerTeamNumber,
    teamName: team.name,
    author: userName(tutor.userId),
    date: s.startedAt,
    startedAt: s.startedAt,
    endedAt: s.endedAt ?? s.startedAt,
    durationMinutes: s.durationMinutes ?? 0,
    mode: s.mode,
    place: s.place,
    attendees: [tutor.userId, ...s.attendeeIds.filter((id) => id !== tutor.userId)].map(userName),
    absentees: tutees.filter((m) => !s.attendeeIds.includes(m.userId)).map((m) => userName(m.userId)),
    evidences: s.evidences,
    learningMethod: w?.learningMethod ?? '',
    textbook: w?.textbook ?? '',
    topic: w?.topic ?? '',
    content: w?.content ?? '',
    achievements: w?.achievements ?? '',
    suggestions: w?.suggestions ?? '',
    tuteeEvaluations: findProgram(team.program).requiresTuteeEvaluation ? evaluations : [],
    status: w?.status ?? 'DRAFT',
    updatedAt: w?.updatedAt ?? s.endedAt ?? s.startedAt,
  };
}

function settle(sub: DbSubmission): DbSubmission {
  if (sub.verdict !== 'PENDING' && sub.verdict !== 'JUDGING') return sub;
  const elapsed = Date.now() - new Date(sub.submittedAt).getTime();
  const db = getDb();
  const idx = db.submissions.findIndex((x) => x.id === sub.id);
  if (elapsed < JUDGE_DELAY_MS / 2) return sub;
  if (elapsed < JUDGE_DELAY_MS) {
    db.submissions[idx] = { ...sub, verdict: 'JUDGING' };
    return db.submissions[idx];
  }
  db.submissions[idx] = fakeJudge(sub, findAssignment(sub.assignmentId));
  return db.submissions[idx];
}

function submissionView(sub: DbSubmission, viewerId: number): Submission {
  const s = settle(sub);
  const assignment = findAssignment(s.assignmentId);
  const isTutor = membership(assignment.teamId, viewerId)?.role === 'TUTOR';
  return {
    ...s,
    userName: userName(s.userId),
    // 숨김 케이스의 입출력은 튜터에게도 결과 화면에서는 보이지 않는다(백엔드와 같은 규칙).
    results: s.results.map((r) => (r.hidden ? { testCaseId: r.testCaseId, hidden: true, verdict: r.verdict, timeMs: r.timeMs, memoryKb: r.memoryKb } : r)),
    code: isTutor || s.userId === viewerId ? s.code : null,
  };
}

function latestSubmission(assignmentId: number, userId: number) {
  return getDb()
    .submissions.filter((s) => s.assignmentId === assignmentId && s.userId === userId)
    .sort((a, b) => b.submittedAt.localeCompare(a.submittedAt))[0];
}

function assignmentView(a: DbAssignment, userId: number): Assignment {
  const db = getDb();
  const isTutor = membership(a.teamId, userId)?.role === 'TUTOR';
  const mine = latestSubmission(a.id, userId);
  const settled = mine ? settle(mine) : null;
  const submitters = new Set(db.submissions.filter((s) => s.assignmentId === a.id).map((s) => s.userId));
  return {
    ...a,
    sessionNumber: a.sessionId ? (db.sessions.find((s) => s.id === a.sessionId)?.number ?? null) : null,
    testCases: isTutor ? a.testCases : a.testCases.filter((t) => !t.hidden),
    mySubmission: settled
      ? { id: settled.id, submittedAt: settled.submittedAt, late: settled.late, verdict: settled.verdict, score: settled.score, graded: settled.graded }
      : null,
    submissionCount: isTutor ? submitters.size : undefined,
  };
}

function dashboardView(team: DbTeam): Dashboard {
  const db = getDb();
  const criteria = findTrack(team.program, team.track);
  const sessions = db.sessions.filter((s) => s.teamId === team.id);
  const tuteeIds = approvedTutees(team.id).map((m) => m.userId);
  const summary = summarizeCompliance(
    sessions.map((s) => ({
      ...s,
      tuteeCount: tuteeIds.length,
      attendedTuteeCount: s.attendeeIds.filter((id) => tuteeIds.includes(id)).length,
    })),
    criteria,
  );
  const program = findProgram(team.program);
  const pending = sessions.filter((s) => s.status === 'ENDED' && weeklyStatus(s.id) !== 'SUBMITTED');
  const alerts: DashboardAlert[] = [];
  pending.forEach((s) =>
    alerts.push({ level: 'WARNING', message: `${s.number}회차 주간보고서를 아직 제출하지 않았습니다.`, link: `/teams/${team.id}/sessions/${s.id}/report` }),
  );
  if (summary.shortSessions > 0) {
    alerts.push({ level: 'DANGER', message: `회당 ${criteria.minMinutesPerSession}분 미만 회차가 ${summary.shortSessions}회 있어 횟수에 포함되지 않습니다.` });
  }
  if (summary.lowAttendanceSessions > 0) {
    alerts.push({
      level: 'DANGER',
      message: `튜티 참여 인원이 기준보다 적은 회차가 ${summary.lowAttendanceSessions}회 있어 횟수에 포함되지 않습니다.`,
    });
  }
  summary.metrics
    .filter((m) => !m.met)
    .forEach((m) => alerts.push({ level: 'INFO', message: `${m.label}: ${m.target - m.current}${m.unit} 더 필요합니다.` }));
  return {
    teamId: team.id,
    program: team.program,
    track: team.track,
    criteria,
    sessionCount: sessions.filter((s) => s.status === 'ENDED').length,
    validSessionCount: summary.metrics[0].current,
    totalMinutes: summary.metrics[1].current,
    offlineCount: summary.metrics[2].current,
    checklist: program.checklist.map((c) => ({ ...c, done: !!team.checklist[c.key] })),
    alerts,
    pendingWeeklyReports: pending.map((s) => s.id),
  };
}

function resultView(team: DbTeam): ResultReport {
  const db = getDb();
  const sessions = db.sessions.filter((s) => s.teamId === team.id && s.status === 'ENDED').sort((a, b) => a.number - b.number);
  const tutor = db.memberships.find((m) => m.teamId === team.id && m.role === 'TUTOR')!;
  const tutees = approvedTutees(team.id);
  const assignments = db.assignments.filter((a) => a.teamId === team.id);
  const scoreRate = (subs: DbSubmission[], max: (s: DbSubmission) => number) => {
    const graded = subs.filter((s) => s.score != null);
    if (!graded.length) return null;
    return graded.reduce((sum, s) => sum + (s.score ?? 0) / max(s), 0) / graded.length;
  };
  const maxOf = (s: DbSubmission) => findAssignment(s.assignmentId).maxScore || 1;
  return {
    teamId: team.id,
    teamName: team.name,
    subject: team.subject,
    program: team.program,
    track: team.track,
    tutorName: userName(tutor.userId),
    periodStart: sessions[0]?.startedAt ?? null,
    periodEnd: sessions[sessions.length - 1]?.startedAt ?? null,
    totalSessions: sessions.length,
    totalMinutes: sessions.reduce((sum, s) => sum + (s.durationMinutes ?? 0), 0),
    rows: sessions.map((s) => ({
      sessionNumber: s.number,
      date: s.startedAt,
      startedAt: s.startedAt,
      endedAt: s.endedAt ?? s.startedAt,
      durationMinutes: s.durationMinutes ?? 0,
      place: s.mode === 'ONLINE' ? '온라인' : placeToString(s.place),
      mode: s.mode,
      topic: db.weekly.find((w) => w.sessionId === s.id)?.topic ?? '',
    })),
    tutees: tutees.map((m) => {
      const u = db.users.find((x) => x.id === m.userId)!;
      const latest = assignments.map((a) => latestSubmission(a.id, u.id)).filter(Boolean) as DbSubmission[];
      return {
        userId: u.id,
        name: u.name,
        studentId: u.studentId,
        absences: sessions.filter((s) => !s.attendeeIds.includes(u.id)).length,
        submissionRate: assignments.length ? latest.length / assignments.length : 0,
        averageScoreRate: scoreRate(latest, maxOf),
      };
    }),
    assignments: assignments.map((a) => {
      const latest = tutees.map((m) => latestSubmission(a.id, m.userId)).filter(Boolean) as DbSubmission[];
      return {
        assignmentId: a.id,
        title: a.title,
        sessionNumber: a.sessionId ? (db.sessions.find((s) => s.id === a.sessionId)?.number ?? null) : null,
        submissionRate: tutees.length ? latest.length / tutees.length : 0,
        averageScoreRate: scoreRate(latest, () => a.maxScore || 1),
      };
    }),
  };
}

function htmlDoc(title: string, body: string) {
  return `<!doctype html><html lang="ko"><head><meta charset="utf-8"><title>${title}</title>
<style>body{font-family:sans-serif;padding:24px}table{border-collapse:collapse;width:100%}td,th{border:1px solid #333;padding:6px;font-size:13px}th{background:#eee}</style>
</head><body><p style="color:#c00">목 서버 미리보기 파일입니다. 실제 서비스에서는 센터 양식(docx)으로 내려받습니다.</p>${body}</body></html>`;
}

function fileResponse(html: string, name: string) {
  return new HttpResponse(html, {
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Content-Disposition': `attachment; filename*=UTF-8''${encodeURIComponent(name)}`,
    },
  });
}

/* ------------------------------------------------------------------ handlers */

export const handlers = [
  /* 인증 */
  http.post(`${API}/auth/portal-verify`, async ({ request }) => {
    await delay(400);
    const body = (await request.json()) as PortalVerifyRequest;
    if (!/^\d{8}$/.test(body.portalId) || body.portalPassword.length < 4) {
      return fail(400, 'PORTAL_AUTH_FAILED', '포털 학번 또는 비밀번호를 확인해 주세요.');
    }
    if (getDb().users.some((u) => u.studentId === body.portalId)) {
      return fail(409, 'ALREADY_REGISTERED', '이미 가입된 학번입니다.');
    }
    return HttpResponse.json({
      verificationToken: `verify-${body.portalId}`,
      name: '신규학생',
      studentId: body.portalId,
      department: '컴퓨터공학과',
    });
  }),

  http.post(`${API}/auth/signup`, async ({ request }) => {
    await delay(200);
    const body = (await request.json()) as SignupRequest;
    const db = getDb();
    const m = /^verify-(\d{8})$/.exec(body.verificationToken);
    if (!m) return fail(400, 'INVALID_VERIFICATION', '재학생 인증을 다시 진행해 주세요.');
    if (db.users.some((u) => u.loginId === body.loginId)) return fail(409, 'DUPLICATE_LOGIN_ID', '이미 사용 중인 아이디입니다.');
    const user = { id: nextId(), loginId: body.loginId, password: body.password, name: '신규학생', studentId: m[1], department: '컴퓨터공학과' };
    db.users.push(user);
    saveDb();
    const { password: _pw, ...view } = user;
    void _pw;
    return HttpResponse.json({ ...issueTokens(user.id), user: view });
  }),

  http.post(`${API}/auth/login`, async ({ request }) => {
    await delay(200);
    const body = (await request.json()) as LoginRequest;
    const user = getDb().users.find((u) => u.loginId === body.loginId && u.password === body.password);
    if (!user) return fail(401, 'INVALID_CREDENTIALS', '아이디 또는 비밀번호가 올바르지 않습니다.');
    const { password: _pw, ...view } = user;
    void _pw;
    return HttpResponse.json({ ...issueTokens(user.id), user: view });
  }),

  http.post(`${API}/auth/refresh`, async ({ request }) => {
    await delay(100);
    const body = (await request.json()) as { refreshToken?: string };
    const m = /^mock-refresh-(\d+)$/.exec(body.refreshToken ?? '');
    const userId = m ? Number(m[1]) : null;
    if (!userId || !getDb().users.some((u) => u.id === userId)) {
      return fail(401, 'INVALID_REFRESH_TOKEN', '다시 로그인해 주세요.');
    }
    return HttpResponse.json(issueTokens(userId));
  }),

  http.get(
    `${API}/users/me`,
    authed(({ userId }) => {
      const { password: _pw, ...view } = getDb().users.find((u) => u.id === userId)!;
      void _pw;
      return HttpResponse.json(view);
    }),
  ),

  http.get(`${API}/programs`, () => HttpResponse.json(DEFAULT_PROGRAMS)),

  /* 팀 */
  http.get(
    `${API}/teams`,
    authed(({ userId }) => {
      const db = getDb();
      const ids = db.memberships.filter((m) => m.userId === userId && m.status !== 'REJECTED').map((m) => m.teamId);
      return HttpResponse.json(db.teams.filter((t) => ids.includes(t.id)).map((t) => teamView(t, userId)));
    }),
  ),

  http.post(
    `${API}/teams`,
    authed(async ({ request, userId }) => {
      const body = (await request.json()) as CreateTeamRequest;
      const db = getDb();
      const now = new Date().toISOString();
      const team: DbTeam = {
        id: nextId(),
        ...body,
        centerTeamNumber: body.centerTeamNumber ?? null,
        inviteCode: inviteCode(),
        trackHistory: [{ from: null, to: body.track, changedAt: now }],
        checklist: {},
        createdAt: now,
      };
      db.teams.push(team);
      db.memberships.push({ id: nextId(), teamId: team.id, userId, role: 'TUTOR', status: 'APPROVED' });
      return HttpResponse.json(teamView(team, userId), { status: 201 });
    }),
  ),

  http.post(
    `${API}/teams/join`,
    authed(async ({ request, userId }) => {
      const { inviteCode: code } = (await request.json()) as { inviteCode: string };
      const db = getDb();
      const team = db.teams.find((t) => t.inviteCode === code.trim().toUpperCase());
      if (!team) throw new MockError(404, 'INVALID_INVITE_CODE', '초대코드를 다시 확인해 주세요.');
      const existing = membership(team.id, userId);
      if (existing && existing.status !== 'REJECTED') throw new MockError(409, 'ALREADY_JOINED', '이미 참여 요청했거나 참여 중인 팀입니다.');
      if (existing) existing.status = 'PENDING';
      else db.memberships.push({ id: nextId(), teamId: team.id, userId, role: 'TUTEE', status: 'PENDING' });
      return HttpResponse.json(teamView(team, userId));
    }),
  ),

  http.get(
    `${API}/teams/:teamId`,
    authed<{ teamId: string }>(({ params, userId }) => {
      const team = findTeam(Number(params.teamId));
      if (!membership(team.id, userId)) throw new MockError(403, 'FORBIDDEN', '이 팀의 멤버가 아닙니다.');
      return HttpResponse.json(teamView(team, userId));
    }),
  ),

  http.post(
    `${API}/teams/:teamId/members/:membershipId/:action`,
    authed<{ teamId: string; membershipId: string; action: string }>(({ params, userId }) => {
      const team = findTeam(Number(params.teamId));
      requireTutor(team.id, userId);
      const m = getDb().memberships.find((x) => x.id === Number(params.membershipId) && x.teamId === team.id);
      if (!m) throw new MockError(404, 'NOT_FOUND', '참여 요청을 찾을 수 없습니다.');
      if (params.action === 'approve') m.status = 'APPROVED';
      else if (params.action === 'reject') m.status = 'REJECTED';
      else throw new MockError(400, 'BAD_REQUEST', '알 수 없는 동작입니다.');
      return HttpResponse.json(teamView(team, userId));
    }),
  ),

  http.patch(
    `${API}/teams/:teamId/track`,
    authed<{ teamId: string }>(async ({ request, params, userId }) => {
      const team = findTeam(Number(params.teamId));
      requireTutor(team.id, userId);
      const { track } = (await request.json()) as { track: TrackType };
      if (track !== team.track) {
        team.trackHistory.push({ from: team.track, to: track, changedAt: new Date().toISOString() });
        team.track = track;
      }
      return HttpResponse.json(teamView(team, userId));
    }),
  ),

  http.patch(
    `${API}/teams/:teamId/center-number`,
    authed<{ teamId: string }>(async ({ request, params, userId }) => {
      const team = findTeam(Number(params.teamId));
      requireTutor(team.id, userId);
      const { centerTeamNumber } = (await request.json()) as { centerTeamNumber: number | null };
      if (centerTeamNumber != null && (!Number.isInteger(centerTeamNumber) || centerTeamNumber < 1)) {
        throw new MockError(400, 'INVALID_TEAM_NUMBER', '팀 번호는 1 이상의 정수입니다.');
      }
      team.centerTeamNumber = centerTeamNumber;
      return HttpResponse.json(teamView(team, userId));
    }),
  ),

  http.post(
    `${API}/teams/:teamId/invite-code`,
    authed<{ teamId: string }>(({ params, userId }) => {
      const team = findTeam(Number(params.teamId));
      requireTutor(team.id, userId);
      team.inviteCode = inviteCode();
      return HttpResponse.json(teamView(team, userId));
    }),
  ),

  /* 장소 즐겨찾기 */
  http.get(
    `${API}/places/favorites`,
    authed(({ userId }) =>
      HttpResponse.json(getDb().favorites.filter((f) => f.userId === userId).map(({ id, building, detail }) => ({ id, building, detail }))),
    ),
  ),
  http.post(
    `${API}/places/favorites`,
    authed(async ({ request, userId }) => {
      const place = (await request.json()) as Place;
      const fav = { id: nextId(), userId, building: place.building, detail: place.detail };
      getDb().favorites.push(fav);
      return HttpResponse.json({ id: fav.id, building: fav.building, detail: fav.detail }, { status: 201 });
    }),
  ),
  http.delete(
    `${API}/places/favorites/:id`,
    authed<{ id: string }>(({ params, userId }) => {
      const db = getDb();
      db.favorites = db.favorites.filter((f) => !(f.id === Number(params.id) && f.userId === userId));
      return new HttpResponse(null, { status: 204 });
    }),
  ),

  /* 회차 */
  http.get(
    `${API}/teams/:teamId/sessions`,
    authed<{ teamId: string }>(({ params, userId }) => {
      const teamId = Number(params.teamId);
      requireMember(teamId, userId);
      const list = getDb()
        .sessions.filter((s) => s.teamId === teamId)
        .sort((a, b) => b.number - a.number)
        .map((s) => sessionView(s, userId));
      return HttpResponse.json(list);
    }),
  ),

  http.post(
    `${API}/teams/:teamId/sessions`,
    authed<{ teamId: string }>(async ({ request, params, userId }) => {
      const teamId = Number(params.teamId);
      requireTutor(teamId, userId);
      const db = getDb();
      if (db.sessions.some((s) => s.teamId === teamId && s.status === 'IN_PROGRESS')) {
        throw new MockError(409, 'SESSION_IN_PROGRESS', '이미 진행 중인 회차가 있습니다.');
      }
      const body = (await request.json()) as StartSessionRequest;
      const number = db.sessions.filter((s) => s.teamId === teamId).reduce((max, s) => Math.max(max, s.number), 0) + 1;
      const session: DbSession = {
        id: nextId(),
        teamId,
        number,
        status: 'IN_PROGRESS',
        mode: body.mode,
        place: body.mode === 'ONLINE' ? null : body.place,
        startedAt: new Date().toISOString(),
        endedAt: null,
        durationMinutes: null,
        attendanceCode: attendanceCode(),
        attendeeIds: [],
        attendedAt: {},
        evidences: [],
      };
      db.sessions.push(session);
      return HttpResponse.json(sessionView(session, userId), { status: 201 });
    }),
  ),

  http.get(
    `${API}/sessions/:sessionId`,
    authed<{ sessionId: string }>(({ params, userId }) => {
      const s = findSession(Number(params.sessionId));
      requireMember(s.teamId, userId);
      return HttpResponse.json(sessionView(s, userId));
    }),
  ),

  http.post(
    `${API}/sessions/:sessionId/end`,
    authed<{ sessionId: string }>(({ params, userId }) => {
      const s = findSession(Number(params.sessionId));
      requireTutor(s.teamId, userId);
      if (s.status === 'ENDED') throw new MockError(409, 'ALREADY_ENDED', '이미 종료된 회차입니다.');
      const end = new Date();
      s.status = 'ENDED';
      s.endedAt = end.toISOString();
      s.durationMinutes = Math.floor((end.getTime() - new Date(s.startedAt).getTime()) / 60000);
      return HttpResponse.json(sessionView(s, userId));
    }),
  ),

  http.patch(
    `${API}/sessions/:sessionId/place`,
    authed<{ sessionId: string }>(async ({ request, params, userId }) => {
      const s = findSession(Number(params.sessionId));
      requireTutor(s.teamId, userId);
      const body = (await request.json()) as UpdatePlaceRequest;
      s.mode = body.mode;
      s.place = body.mode === 'ONLINE' ? null : body.place;
      return HttpResponse.json(sessionView(s, userId));
    }),
  ),

  http.post(
    `${API}/sessions/:sessionId/attendance`,
    authed<{ sessionId: string }>(async ({ request, params, userId }) => {
      const s = findSession(Number(params.sessionId));
      const m = requireMember(s.teamId, userId);
      if (m.role !== 'TUTEE') throw new MockError(400, 'NOT_TUTEE', '튜티만 출석할 수 있습니다.');
      if (s.status !== 'IN_PROGRESS') throw new MockError(409, 'SESSION_NOT_IN_PROGRESS', '진행 중인 회차가 아닙니다.');
      const { code } = (await request.json()) as { code: string };
      if (code !== s.attendanceCode) throw new MockError(400, 'INVALID_ATTENDANCE_CODE', '출석 코드가 올바르지 않습니다.');
      if (!s.attendeeIds.includes(userId)) {
        s.attendeeIds.push(userId);
        s.attendedAt[userId] = new Date().toISOString();
      }
      return HttpResponse.json(sessionView(s, userId));
    }),
  ),

  http.post(
    `${API}/sessions/:sessionId/evidences`,
    authed<{ sessionId: string }>(async ({ request, params, userId }) => {
      const s = findSession(Number(params.sessionId));
      requireTutor(s.teamId, userId);
      const form = await request.formData();
      const kind = form.get('kind') as EvidenceKind;
      const source = form.get('source') as EvidenceSource;
      const image = form.get('image');
      if (!(image instanceof Blob)) throw new MockError(400, 'NO_IMAGE', '사진이 없습니다.');
      if (source === 'SCREEN' && s.mode !== 'ONLINE') {
        throw new MockError(400, 'SCREEN_ONLY_ONLINE', '화면 캡처는 온라인 회차에서만 쓸 수 있습니다.');
      }
      const team = findTeam(s.teamId);
      const capturedAt = new Date().toISOString();
      const lines = [`${formatDate(capturedAt)} ${formatTime(capturedAt)}`, `${team.name} ${s.number}회차`];
      const imageUrl = image.type.startsWith('image/') ? await watermark(image, lines) : await blobToDataUrl(image);
      const evidence = { id: nextId(), kind, source, imageUrl, capturedAt };
      s.evidences = [...s.evidences.filter((e) => e.kind !== kind), evidence];
      return HttpResponse.json(evidence, { status: 201 });
    }),
  ),

  http.delete(
    `${API}/sessions/:sessionId/evidences/:evidenceId`,
    authed<{ sessionId: string; evidenceId: string }>(({ params, userId }) => {
      const s = findSession(Number(params.sessionId));
      requireTutor(s.teamId, userId);
      s.evidences = s.evidences.filter((e) => e.id !== Number(params.evidenceId));
      return new HttpResponse(null, { status: 204 });
    }),
  ),

  /* 주간보고서 */
  http.get(
    `${API}/sessions/:sessionId/weekly-report`,
    authed<{ sessionId: string }>(({ params, userId }) => {
      const s = findSession(Number(params.sessionId));
      requireMember(s.teamId, userId);
      if (s.status !== 'ENDED') throw new MockError(409, 'SESSION_NOT_ENDED', '회차가 끝난 뒤 보고서가 만들어집니다.');
      return HttpResponse.json(weeklyView(s));
    }),
  ),

  http.put(
    `${API}/sessions/:sessionId/weekly-report`,
    authed<{ sessionId: string }>(async ({ request, params, userId }) => {
      const s = findSession(Number(params.sessionId));
      requireTutor(s.teamId, userId);
      const { tuteeEvaluations = [], ...body } = (await request.json()) as WeeklyReportInput;
      const db = getDb();
      // 자동 초안과 같거나 비어 있으면 수정본을 지우고 초안을 쓴다.
      const sessionAssignments = db.assignments.filter((a) => a.sessionId === s.id);
      for (const e of tuteeEvaluations) {
        db.evaluations = db.evaluations.filter((x) => !(x.sessionId === s.id && x.userId === e.userId));
        const text = e.text.trim();
        const draft = draftEvaluation(sessionAssignments.map((a) => evaluationSource(a, e.userId)));
        if (text && text !== draft) db.evaluations.push({ sessionId: s.id, userId: e.userId, text });
      }
      const existing = db.weekly.find((w) => w.sessionId === s.id);
      const next = { ...body, sessionId: s.id, status: existing?.status ?? ('DRAFT' as const), updatedAt: new Date().toISOString() };
      db.weekly = [...db.weekly.filter((w) => w.sessionId !== s.id), next];
      return HttpResponse.json(weeklyView(s));
    }),
  ),

  http.post(
    `${API}/sessions/:sessionId/weekly-report/submit`,
    authed<{ sessionId: string }>(({ params, userId }) => {
      const s = findSession(Number(params.sessionId));
      requireTutor(s.teamId, userId);
      const kinds = new Set(s.evidences.map((e) => e.kind));
      if (!kinds.has('GROUP') || !kinds.has('CONTENT')) {
        throw new MockError(400, 'EVIDENCE_REQUIRED', '단체사진과 학습 내용 사진이 모두 있어야 완료할 수 있습니다.');
      }
      const w = getDb().weekly.find((x) => x.sessionId === s.id);
      if (!w || !w.topic.trim() || !w.content.trim()) {
        throw new MockError(400, 'REPORT_INCOMPLETE', '주제와 내용을 입력하고 저장해 주세요.');
      }
      w.status = 'SUBMITTED';
      w.updatedAt = new Date().toISOString();
      return HttpResponse.json(weeklyView(s));
    }),
  ),

  http.get(
    `${API}/sessions/:sessionId/weekly-report/docx`,
    authed<{ sessionId: string }>(({ params, userId }) => {
      const s = findSession(Number(params.sessionId));
      requireMember(s.teamId, userId);
      const r = weeklyView(s);
      const team = findTeam(s.teamId);
      const cell = (v: string) => v.replace(/\n/g, '<br>');
      const body = `<h2>창의나눔튜터링 주간 학습보고서</h2><table>
${weeklyFormRows(r).map(([k, v]) => `<tr><th>${k}</th><td>${cell(v)}</td></tr>`).join('')}
${r.tuteeEvaluations.map((e) => `<tr><th>활동평가 ${e.name}</th><td>${cell(e.text)}</td></tr>`).join('')}</table>
<h3>증빙 활동사진</h3>
${r.evidences.map((e) => `<img src="${e.imageUrl}" style="width:45%;margin:8px">`).join('')}`;
      return fileResponse(htmlDoc('주간보고서', body), weeklyReportFileName(r.teamNumber, team.name, r.sessionNumber, 'html'));
    }),
  ),

  /* 대시보드, 결과보고서 */
  http.get(
    `${API}/teams/:teamId/dashboard`,
    authed<{ teamId: string }>(({ params, userId }) => {
      const team = findTeam(Number(params.teamId));
      requireMember(team.id, userId);
      return HttpResponse.json(dashboardView(team));
    }),
  ),

  http.put(
    `${API}/teams/:teamId/checklist/:key`,
    authed<{ teamId: string; key: string }>(async ({ request, params, userId }) => {
      const team = findTeam(Number(params.teamId));
      requireTutor(team.id, userId);
      const { done } = (await request.json()) as { done: boolean };
      team.checklist[params.key as ChecklistKey] = done;
      return HttpResponse.json(dashboardView(team));
    }),
  ),

  http.get(
    `${API}/teams/:teamId/result-report`,
    authed<{ teamId: string }>(({ params, userId }) => {
      const team = findTeam(Number(params.teamId));
      requireTutor(team.id, userId);
      return HttpResponse.json(resultView(team));
    }),
  ),

  http.get(
    `${API}/teams/:teamId/result-report/docx`,
    authed<{ teamId: string }>(({ params, userId }) => {
      const team = findTeam(Number(params.teamId));
      requireTutor(team.id, userId);
      const r = resultView(team);
      const rows = r.rows
        .map((x) => `<tr><td>${x.sessionNumber}</td><td>${formatDate(x.date)} ${formatTime(x.startedAt)}~${formatTime(x.endedAt)}</td><td>${x.place}</td><td>${x.mode === 'ONLINE' ? '온라인' : '오프라인'}</td><td>${x.topic}</td></tr>`)
        .join('');
      const body = `<h2>${PROGRAM_LABEL[team.program]} 결과보고서</h2><p>${r.teamName} / 튜터 ${r.tutorName} / 총 ${r.totalSessions}차시 ${r.totalMinutes}분</p>
<table><tr><th>차시</th><th>일시</th><th>장소</th><th>운영 방법</th><th>주요 내용</th></tr>${rows}</table>`;
      return fileResponse(htmlDoc('결과보고서', body), `결과보고서_${team.name}.html`);
    }),
  ),

  /* 과제 */
  http.get(
    `${API}/teams/:teamId/assignments`,
    authed<{ teamId: string }>(({ params, userId }) => {
      const teamId = Number(params.teamId);
      requireMember(teamId, userId);
      const list = getDb()
        .assignments.filter((a) => a.teamId === teamId)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
        .map((a) => assignmentView(a, userId));
      return HttpResponse.json(list);
    }),
  ),

  http.post(
    `${API}/teams/:teamId/assignments`,
    authed<{ teamId: string }>(async ({ request, params, userId }) => {
      const teamId = Number(params.teamId);
      requireTutor(teamId, userId);
      const body = (await request.json()) as CreateAssignmentRequest;
      const a: DbAssignment = {
        id: nextId(),
        teamId,
        ...body,
        testCases: body.type === 'CODE' ? body.testCases.map((t) => ({ ...t, id: nextId() })) : [],
        createdAt: new Date().toISOString(),
      };
      getDb().assignments.push(a);
      return HttpResponse.json(assignmentView(a, userId), { status: 201 });
    }),
  ),

  http.get(
    `${API}/assignments/:id`,
    authed<{ id: string }>(({ params, userId }) => {
      const a = findAssignment(Number(params.id));
      requireMember(a.teamId, userId);
      return HttpResponse.json(assignmentView(a, userId));
    }),
  ),

  http.post(
    `${API}/assignments/:id/submissions`,
    authed<{ id: string }>(async ({ request, params, userId }) => {
      const a = findAssignment(Number(params.id));
      const m = requireMember(a.teamId, userId);
      if (m.role !== 'TUTEE') throw new MockError(400, 'NOT_TUTEE', '튜티만 제출할 수 있습니다.');
      if (a.type !== 'MANUAL') throw new MockError(400, 'WRONG_TYPE', '코드 과제는 코드로 제출해 주세요.');
      const form = await request.formData();
      const files = form.getAll('files').filter((f): f is File => f instanceof File);
      if (!files.length) throw new MockError(400, 'NO_FILE', '파일을 한 개 이상 올려 주세요.');
      const now = new Date().toISOString();
      const sub: DbSubmission = {
        id: nextId(),
        assignmentId: a.id,
        userId,
        submittedAt: now,
        late: now > a.dueAt,
        verdict: null,
        score: null,
        graded: false,
        files: await Promise.all(files.map(async (f) => ({ id: nextId(), name: f.name, contentType: f.type, url: await blobToDataUrl(f) }))),
        code: null,
        compileMessage: null,
        results: [],
        comment: null,
      };
      getDb().submissions.push(sub);
      return HttpResponse.json(submissionView(sub, userId), { status: 201 });
    }),
  ),

  http.post(
    `${API}/assignments/:id/submissions/code`,
    authed<{ id: string }>(async ({ request, params, userId }) => {
      const a = findAssignment(Number(params.id));
      const m = requireMember(a.teamId, userId);
      if (m.role !== 'TUTEE') throw new MockError(400, 'NOT_TUTEE', '튜티만 제출할 수 있습니다.');
      if (a.type !== 'CODE') throw new MockError(400, 'WRONG_TYPE', '이 과제는 파일로 제출합니다.');
      const { code } = (await request.json()) as { code: string };
      if (code.length > 64 * 1024) throw new MockError(413, 'CODE_TOO_LARGE', '코드는 64KB 이하만 제출할 수 있습니다.');
      const now = new Date().toISOString();
      const sub: DbSubmission = {
        id: nextId(),
        assignmentId: a.id,
        userId,
        submittedAt: now,
        late: now > a.dueAt,
        verdict: 'PENDING',
        score: null,
        graded: false,
        files: [],
        code,
        compileMessage: null,
        results: [],
        comment: null,
      };
      getDb().submissions.push(sub);
      return HttpResponse.json(submissionView(sub, userId), { status: 202 });
    }),
  ),

  http.get(
    `${API}/assignments/:id/submissions/me`,
    authed<{ id: string }>(({ params, userId }) => {
      const a = findAssignment(Number(params.id));
      requireMember(a.teamId, userId);
      const list = getDb()
        .submissions.filter((s) => s.assignmentId === a.id && s.userId === userId)
        .sort((x, y) => y.submittedAt.localeCompare(x.submittedAt))
        .map((s) => submissionView(s, userId));
      return HttpResponse.json(list);
    }),
  ),

  http.get(
    `${API}/assignments/:id/submissions`,
    authed<{ id: string }>(({ params, userId }) => {
      const a = findAssignment(Number(params.id));
      requireTutor(a.teamId, userId);
      const latest = approvedTutees(a.teamId)
        .map((m) => latestSubmission(a.id, m.userId))
        .filter(Boolean)
        .map((s) => submissionView(s!, userId));
      return HttpResponse.json(latest);
    }),
  ),

  http.get(
    `${API}/submissions/:id`,
    authed<{ id: string }>(({ params, userId }) => {
      const sub = getDb().submissions.find((s) => s.id === Number(params.id));
      if (!sub) throw new MockError(404, 'NOT_FOUND', '제출을 찾을 수 없습니다.');
      const a = findAssignment(sub.assignmentId);
      const m = requireMember(a.teamId, userId);
      if (m.role !== 'TUTOR' && sub.userId !== userId) throw new MockError(403, 'FORBIDDEN', '본인 제출만 볼 수 있습니다.');
      return HttpResponse.json(submissionView(sub, userId));
    }),
  ),

  http.put(
    `${API}/submissions/:id/grade`,
    authed<{ id: string }>(async ({ request, params, userId }) => {
      const db = getDb();
      const sub = db.submissions.find((s) => s.id === Number(params.id));
      if (!sub) throw new MockError(404, 'NOT_FOUND', '제출을 찾을 수 없습니다.');
      const a = findAssignment(sub.assignmentId);
      requireTutor(a.teamId, userId);
      const body = (await request.json()) as GradeRequest;
      if (body.score < 0 || body.score > a.maxScore) throw new MockError(400, 'INVALID_SCORE', `점수는 0~${a.maxScore} 사이여야 합니다.`);
      sub.score = body.score;
      sub.comment = body.comment;
      sub.graded = true;
      return HttpResponse.json(submissionView(sub, userId));
    }),
  ),

  /* 알림 */
  http.get(
    `${API}/notifications`,
    authed(({ userId }) => {
      const db = getDb();
      // 튜터에게는 미제출 주간보고서를 알림으로 보여준다.
      const generated = db.memberships
        .filter((m) => m.userId === userId && m.role === 'TUTOR' && m.status === 'APPROVED')
        .flatMap((m) => dashboardView(findTeam(m.teamId)).alerts.filter((a) => a.level !== 'INFO'))
        .map((a, i) => ({ id: -(i + 1), message: a.message, link: a.link ?? null, read: false, createdAt: new Date().toISOString() }));
      const stored = db.notifications.filter((n) => n.userId === userId).map(({ userId: _u, ...n }) => (void _u, n));
      return HttpResponse.json([...generated, ...stored]);
    }),
  ),
  http.post(
    `${API}/notifications/:id/read`,
    authed<{ id: string }>(({ params, userId }) => {
      const n = getDb().notifications.find((x) => x.id === Number(params.id) && x.userId === userId);
      if (n) n.read = true;
      return new HttpResponse(null, { status: 204 });
    }),
  ),
];
