import { createBrowserRouter, Navigate } from 'react-router-dom';
import { GuestOnly, RequireAuth } from './features/auth/guards';
import { AppLayout, PlainContainer } from './layouts/AppLayout';
import { TeamLayout } from './layouts/TeamLayout';
import { LoginPage } from './pages/auth/LoginPage';
import { SignupPage } from './pages/auth/SignupPage';
import { TeamListPage } from './pages/teams/TeamListPage';
import { CreateTeamPage } from './pages/teams/CreateTeamPage';
import { JoinTeamPage } from './pages/teams/JoinTeamPage';
import { MembersPage } from './pages/team/MembersPage';
import { SessionListPage } from './pages/sessions/SessionListPage';
import { SessionDetailPage } from './pages/sessions/SessionDetailPage';
import { CapturePage } from './pages/sessions/CapturePage';
import { WeeklyReportPage } from './pages/reports/WeeklyReportPage';
import { TuteeEvaluationPage } from './pages/reports/TuteeEvaluationPage';
import { AssignmentListPage } from './pages/assignments/AssignmentListPage';
import { CreateAssignmentPage } from './pages/assignments/CreateAssignmentPage';
import { AssignmentDetailPage } from './pages/assignments/AssignmentDetailPage';
import { SubmissionPage } from './pages/assignments/SubmissionPage';
import { NotFoundPage } from './pages/NotFoundPage';

export const routes = [
  {
    element: <GuestOnly />,
    children: [
      { path: '/login', element: <LoginPage /> },
      { path: '/signup', element: <SignupPage /> },
    ],
  },
  {
    element: <RequireAuth />,
    children: [
      {
        element: <AppLayout />,
        children: [
          {
            element: <PlainContainer />,
            children: [
              { path: '/', element: <TeamListPage /> },
              { path: '/teams/new', element: <CreateTeamPage /> },
              { path: '/join', element: <JoinTeamPage /> },
            ],
          },
          {
            path: '/teams/:teamId',
            element: <TeamLayout />,
            children: [
              { index: true, element: <Navigate to="sessions" replace /> },
              { path: 'members', element: <MembersPage /> },
              { path: 'sessions', element: <SessionListPage /> },
              { path: 'sessions/:sessionId', element: <SessionDetailPage /> },
              { path: 'sessions/:sessionId/capture/:kind', element: <CapturePage /> },
              { path: 'sessions/:sessionId/report', element: <WeeklyReportPage /> },
              { path: 'sessions/:sessionId/evaluation', element: <TuteeEvaluationPage /> },
              { path: 'assignments', element: <AssignmentListPage /> },
              { path: 'assignments/new', element: <CreateAssignmentPage /> },
              { path: 'assignments/:assignmentId', element: <AssignmentDetailPage /> },
              { path: 'assignments/:assignmentId/submissions/:submissionId', element: <SubmissionPage /> },
            ],
          },
        ],
      },
    ],
  },
  { path: '/teams', element: <Navigate to="/" replace /> },
  { path: '*', element: <NotFoundPage /> },
];

export const router = createBrowserRouter(routes);
