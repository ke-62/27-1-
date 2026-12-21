import { Link, Outlet } from 'react-router-dom';
import { useAuth } from '@/features/auth/AuthContext';
import { useNotifications } from '@/hooks/queries';

export function AppLayout() {
  const { user, signOut } = useAuth();
  const { data: notifications } = useNotifications(!!user);
  const unread = notifications?.filter((n) => !n.read).length ?? 0;
  return (
    <div className="min-h-dvh">
      <header className="sticky top-0 z-30 border-b border-gray-200 bg-white/90 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-5xl items-center justify-between px-4">
          <Link to="/" className="flex items-center gap-2 font-bold text-brand-700">
            <img src="/icons/icon.svg" alt="" className="h-7 w-7" />
            <span>튜터링 도우미</span>
          </Link>
          <div className="flex items-center gap-1">
            <Link to="/notifications" className="relative rounded-lg p-2 hover:bg-gray-100" aria-label={`알림 ${unread}개`}>
              <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M6 8a6 6 0 1 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
                <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
              </svg>
              {unread > 0 && (
                <span className="absolute right-1 top-1 min-w-[18px] rounded-full bg-brand-600 px-1 text-center text-[11px] font-bold leading-[18px] text-white">
                  {unread > 9 ? '9+' : unread}
                </span>
              )}
            </Link>
            <span className="hidden text-sm text-gray-600 sm:inline">{user?.name}</span>
            <button onClick={signOut} className="rounded-lg px-2 py-1.5 text-sm text-gray-600 hover:bg-gray-100">
              로그아웃
            </button>
          </div>
        </div>
      </header>
      <Outlet />
    </div>
  );
}

export function PlainContainer() {
  return (
    <main className="mx-auto max-w-2xl px-4 py-5 pb-24">
      <Outlet />
    </main>
  );
}
