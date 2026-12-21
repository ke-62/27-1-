import type { ApiError } from './types';

const TOKEN_KEY = 'tutoring.accessToken';
const REFRESH_KEY = 'tutoring.refreshToken';

/** 액세스 토큰(짧은 만료)과 재발급 토큰(긴 만료)을 보관한다. */
export const tokenStore = {
  get: () => localStorage.getItem(TOKEN_KEY),
  getRefresh: () => localStorage.getItem(REFRESH_KEY),
  set: (token: string, refreshToken?: string) => {
    localStorage.setItem(TOKEN_KEY, token);
    if (refreshToken) localStorage.setItem(REFRESH_KEY, refreshToken);
  },
  clear: () => {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(REFRESH_KEY);
  },
};

export const API_BASE = (import.meta.env.VITE_API_BASE_URL as string | undefined) ?? '/api';

export class HttpError extends Error implements ApiError {
  constructor(
    public status: number,
    public code: string,
    message: string,
  ) {
    super(message);
  }
}

type Listener = () => void;
const unauthorizedListeners = new Set<Listener>();
/** 토큰 재발급까지 실패해 인증이 끊기면 호출된다(로그아웃 처리용). */
export function onUnauthorized(fn: Listener) {
  unauthorizedListeners.add(fn);
  return () => unauthorizedListeners.delete(fn);
}

function buildUrl(path: string) {
  return `${API_BASE}${path}`;
}

async function parseError(res: Response): Promise<HttpError> {
  let code = 'UNKNOWN';
  let message = `요청에 실패했습니다 (${res.status})`;
  try {
    const body = (await res.json()) as Partial<ApiError>;
    if (body.code) code = body.code;
    if (body.message) message = body.message;
  } catch {
    /* 본문이 JSON 이 아니면 기본 메시지 */
  }
  return new HttpError(res.status, code, message);
}

let refreshing: Promise<boolean> | null = null;

/** 재발급 토큰으로 새 액세스 토큰을 받는다. 동시에 여러 요청이 401 을 받아도 재발급은 한 번만 한다. */
function refreshAccessToken(): Promise<boolean> {
  const refreshToken = tokenStore.getRefresh();
  if (!refreshToken) return Promise.resolve(false);
  refreshing ??= fetch(buildUrl('/auth/refresh'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ refreshToken }),
  })
    .then(async (res) => {
      if (!res.ok) return false;
      const body = (await res.json()) as { accessToken: string; refreshToken?: string };
      tokenStore.set(body.accessToken, body.refreshToken);
      return true;
    })
    .catch(() => false)
    .finally(() => {
      refreshing = null;
    });
  return refreshing;
}

/**
 * 액세스 토큰을 붙여 요청하고, 만료(401)되면 한 번 재발급한 뒤 다시 요청한다.
 * 재발급도 실패하면 로그아웃 리스너를 호출한다.
 */
async function authFetch(path: string, init: RequestInit = {}): Promise<Response> {
  const send = () => {
    const headers = new Headers(init.headers);
    const token = tokenStore.get();
    if (token) headers.set('Authorization', `Bearer ${token}`);
    return fetch(buildUrl(path), { ...init, headers });
  };
  let res = await send();
  if (res.status === 401 && tokenStore.get() && !path.startsWith('/auth/')) {
    if (await refreshAccessToken()) res = await send();
    if (res.status === 401) unauthorizedListeners.forEach((fn) => fn());
  }
  return res;
}

async function request<T>(method: string, path: string, body?: unknown, init?: RequestInit): Promise<T> {
  const headers = new Headers(init?.headers);
  let payload: BodyInit | undefined;
  if (body instanceof FormData) {
    payload = body;
  } else if (body !== undefined) {
    headers.set('Content-Type', 'application/json');
    payload = JSON.stringify(body);
  }
  const res = await authFetch(path, { ...init, method, headers, body: payload });
  if (!res.ok) throw await parseError(res);
  if (res.status === 204) return undefined as T;
  const type = res.headers.get('Content-Type') ?? '';
  return (type.includes('application/json') ? await res.json() : await res.text()) as T;
}

export const http = {
  get: <T>(path: string) => request<T>('GET', path),
  post: <T>(path: string, body?: unknown) => request<T>('POST', path, body),
  put: <T>(path: string, body?: unknown) => request<T>('PUT', path, body),
  patch: <T>(path: string, body?: unknown) => request<T>('PATCH', path, body),
  delete: <T>(path: string) => request<T>('DELETE', path),
};

/** docx 등 파일을 받아 브라우저 다운로드로 저장한다. */
export async function downloadFile(path: string, fallbackName: string) {
  const res = await authFetch(path);
  if (!res.ok) throw await parseError(res);
  const blob = await res.blob();
  const disposition = res.headers.get('Content-Disposition') ?? '';
  const match = /filename\*=UTF-8''([^;]+)|filename="?([^";]+)"?/i.exec(disposition);
  const name = match ? decodeURIComponent(match[1] ?? match[2]) : fallbackName;
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function errorMessage(err: unknown): string {
  if (err instanceof HttpError) return err.message;
  if (err instanceof Error) return err.message;
  return '알 수 없는 오류가 발생했습니다.';
}
