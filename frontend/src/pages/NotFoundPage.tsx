import { LinkButton } from '@/components/ui';

export function NotFoundPage() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-4 p-6 text-center">
      <p className="text-5xl font-bold text-brand-600">404</p>
      <p className="text-gray-600">페이지를 찾을 수 없습니다.</p>
      <LinkButton to="/">처음으로</LinkButton>
    </main>
  );
}
