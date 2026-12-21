import { render } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { RouterProvider, createMemoryRouter } from 'react-router-dom';
import { routes } from '@/router';
import { AuthProvider } from '@/features/auth/AuthContext';
import { ToastProvider } from '@/components/Toast';
import { tokenStore } from '@/api/client';

/** 실제 라우트와 MSW 목 서버로 앱 전체를 띄운다. userId 를 주면 그 사용자로 로그인한 상태. */
export function renderApp(path: string, opts: { userId?: number } = {}) {
  if (opts.userId) tokenStore.set(`mock-token-${opts.userId}`);
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  const utils = render(
    <QueryClientProvider client={client}>
      <ToastProvider>
        <AuthProvider>
          <RouterProvider router={router} />
        </AuthProvider>
      </ToastProvider>
    </QueryClientProvider>,
  );
  return { ...utils, router, client };
}

export const TUTOR = 1;
export const TUTEE = 2;
