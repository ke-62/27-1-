import { Link } from 'react-router-dom';
import { EmptyState, ErrorState, Loading, PageHeader } from '@/components/ui';
import { useNotifications } from '@/hooks/queries';
import { formatDateTime } from '@/lib/format';

export function NotificationsPage() {
  const q = useNotifications();
  return (
    <>
      <PageHeader title="알림" subtitle="미제출 보고서와 기준 미달이 예상되는 항목을 알려 드립니다." back="/" />
      {q.isPending && <Loading />}
      {q.isError && <ErrorState error={q.error} onRetry={() => q.refetch()} />}
      {q.data?.length === 0 && <EmptyState title="새 알림이 없습니다" />}
      <ul className="space-y-2">
        {q.data?.map((n) => {
          const body = (
            <>
              <p className="text-sm">{n.message}</p>
              <p className="mt-1 text-xs text-gray-400">{formatDateTime(n.createdAt)}</p>
            </>
          );
          const cls = `block rounded-xl border p-3 ${n.read ? 'border-gray-200 bg-white' : 'border-brand-100 bg-brand-50'}`;
          return (
            <li key={n.id}>
              {n.link ? (
                <Link to={n.link} className={cls}>
                  {body}
                </Link>
              ) : (
                <div className={cls}>{body}</div>
              )}
            </li>
          );
        })}
      </ul>
    </>
  );
}
