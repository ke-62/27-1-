import { http } from './client';
import type {
  Assignment,
  ChecklistKey,
  CreateAssignmentRequest,
  CreateTeamRequest,
  Dashboard,
  EvidenceKind,
  EvidenceSource,
  FavoritePlace,
  GradeRequest,
  LoginRequest,
  Notification,
  Place,
  PortalVerifyRequest,
  PortalVerifyResponse,
  ProgramCriteria,
  ResultReport,
  Session,
  SignupRequest,
  StartSessionRequest,
  Submission,
  Team,
  TokenResponse,
  TrackType,
  TuteeEvaluationInput,
  UpdatePlaceRequest,
  User,
  WeeklyReport,
  WeeklyReportInput,
  Evidence,
} from './types';

export const authApi = {
  portalVerify: (body: PortalVerifyRequest) => http.post<PortalVerifyResponse>('/auth/portal-verify', body),
  signup: (body: SignupRequest) => http.post<TokenResponse>('/auth/signup', body),
  login: (body: LoginRequest) => http.post<TokenResponse>('/auth/login', body),
  me: () => http.get<User>('/users/me'),
};

export const programApi = {
  list: () => http.get<ProgramCriteria[]>('/programs'),
};

export const teamApi = {
  list: () => http.get<Team[]>('/teams'),
  get: (teamId: number) => http.get<Team>(`/teams/${teamId}`),
  create: (body: CreateTeamRequest) => http.post<Team>('/teams', body),
  join: (inviteCode: string) => http.post<Team>('/teams/join', { inviteCode }),
  approve: (teamId: number, membershipId: number) =>
    http.post<Team>(`/teams/${teamId}/members/${membershipId}/approve`),
  reject: (teamId: number, membershipId: number) =>
    http.post<Team>(`/teams/${teamId}/members/${membershipId}/reject`),
  changeTrack: (teamId: number, track: TrackType) => http.patch<Team>(`/teams/${teamId}/track`, { track }),
  regenerateInvite: (teamId: number) => http.post<Team>(`/teams/${teamId}/invite-code`),
};

export const placeApi = {
  favorites: () => http.get<FavoritePlace[]>('/places/favorites'),
  addFavorite: (place: Place) => http.post<FavoritePlace>('/places/favorites', place),
  removeFavorite: (id: number) => http.delete<void>(`/places/favorites/${id}`),
};

export const sessionApi = {
  list: (teamId: number) => http.get<Session[]>(`/teams/${teamId}/sessions`),
  get: (sessionId: number) => http.get<Session>(`/sessions/${sessionId}`),
  start: (teamId: number, body: StartSessionRequest) => http.post<Session>(`/teams/${teamId}/sessions`, body),
  end: (sessionId: number) => http.post<Session>(`/sessions/${sessionId}/end`),
  updatePlace: (sessionId: number, body: UpdatePlaceRequest) => http.patch<Session>(`/sessions/${sessionId}/place`, body),
  attend: (sessionId: number, code: string) => http.post<Session>(`/sessions/${sessionId}/attendance`, { code }),
  uploadEvidence: (sessionId: number, kind: EvidenceKind, source: EvidenceSource, image: Blob) => {
    const form = new FormData();
    form.append('kind', kind);
    form.append('source', source);
    form.append('image', image, `${kind.toLowerCase()}.jpg`);
    return http.post<Evidence>(`/sessions/${sessionId}/evidences`, form);
  },
  deleteEvidence: (sessionId: number, evidenceId: number) =>
    http.delete<void>(`/sessions/${sessionId}/evidences/${evidenceId}`),
};

export const reportApi = {
  weekly: (sessionId: number) => http.get<WeeklyReport>(`/sessions/${sessionId}/weekly-report`),
  saveWeekly: (sessionId: number, body: WeeklyReportInput) =>
    http.put<WeeklyReport>(`/sessions/${sessionId}/weekly-report`, body),
  submitWeekly: (sessionId: number) => http.post<WeeklyReport>(`/sessions/${sessionId}/weekly-report/submit`),
  weeklyDocxPath: (sessionId: number) => `/sessions/${sessionId}/weekly-report/docx`,
  evaluate: (sessionId: number, body: TuteeEvaluationInput) =>
    http.put<void>(`/sessions/${sessionId}/tutee-evaluation`, body),
  result: (teamId: number) => http.get<ResultReport>(`/teams/${teamId}/result-report`),
  resultDocxPath: (teamId: number) => `/teams/${teamId}/result-report/docx`,
};

export const dashboardApi = {
  get: (teamId: number) => http.get<Dashboard>(`/teams/${teamId}/dashboard`),
  toggleChecklist: (teamId: number, key: ChecklistKey, done: boolean) =>
    http.put<Dashboard>(`/teams/${teamId}/checklist/${key}`, { done }),
};

export const assignmentApi = {
  list: (teamId: number) => http.get<Assignment[]>(`/teams/${teamId}/assignments`),
  get: (assignmentId: number) => http.get<Assignment>(`/assignments/${assignmentId}`),
  create: (teamId: number, body: CreateAssignmentRequest) => http.post<Assignment>(`/teams/${teamId}/assignments`, body),
  submitFiles: (assignmentId: number, files: File[]) => {
    const form = new FormData();
    files.forEach((f) => form.append('files', f, f.name));
    return http.post<Submission>(`/assignments/${assignmentId}/submissions`, form);
  },
  submitCode: (assignmentId: number, code: string) =>
    http.post<Submission>(`/assignments/${assignmentId}/submissions/code`, { language: 'C', code }),
  submissions: (assignmentId: number) => http.get<Submission[]>(`/assignments/${assignmentId}/submissions`),
  mySubmissions: (assignmentId: number) => http.get<Submission[]>(`/assignments/${assignmentId}/submissions/me`),
  submission: (submissionId: number) => http.get<Submission>(`/submissions/${submissionId}`),
  grade: (submissionId: number, body: GradeRequest) => http.put<Submission>(`/submissions/${submissionId}/grade`, body),
};

export const notificationApi = {
  list: () => http.get<Notification[]>('/notifications'),
  read: (id: number) => http.post<void>(`/notifications/${id}/read`),
};
