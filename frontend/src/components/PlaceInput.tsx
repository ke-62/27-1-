import { useFavoriteMutations, useFavorites } from '@/hooks/queries';
import type { Place } from '@/api/types';
import { useToast } from './Toast';
import { errorMessage } from '@/api/client';

export function PlaceInput({ value, onChange }: { value: Place; onChange: (p: Place) => void }) {
  const { data: favorites } = useFavorites();
  const fav = useFavoriteMutations();
  const toast = useToast();
  const exists = favorites?.some((f) => f.building === value.building.trim() && f.detail === value.detail.trim());
  const canSave = value.building.trim() && !exists;

  return (
    <div className="space-y-2">
      {!!favorites?.length && (
        <div className="flex flex-wrap gap-2" aria-label="즐겨찾는 장소">
          {favorites.map((f) => (
            <span key={f.id} className="inline-flex items-center rounded-full border border-gray-300 bg-white text-sm">
              <button type="button" className="py-1 pl-3 pr-1" onClick={() => onChange({ building: f.building, detail: f.detail })}>
                {f.building} {f.detail}
              </button>
              <button
                type="button"
                aria-label={`${f.building} ${f.detail} 즐겨찾기 삭제`}
                className="px-2 py-1 text-gray-400 hover:text-red-600"
                onClick={() => fav.remove.mutate(f.id)}
              >
                ×
              </button>
            </span>
          ))}
        </div>
      )}
      <div className="grid grid-cols-2 gap-2">
        <input
          className="input"
          placeholder="건물 (예: 대양AI센터)"
          aria-label="건물"
          value={value.building}
          onChange={(e) => onChange({ ...value, building: e.target.value })}
        />
        <input
          className="input"
          placeholder="층, 호실"
          aria-label="상세 장소"
          value={value.detail}
          onChange={(e) => onChange({ ...value, detail: e.target.value })}
        />
      </div>
      {canSave && (
        <button
          type="button"
          className="text-sm font-medium text-brand-700"
          onClick={() =>
            fav.add.mutate(
              { building: value.building.trim(), detail: value.detail.trim() },
              { onSuccess: () => toast.show('즐겨찾기에 저장했습니다.', 'success'), onError: (e) => toast.show(errorMessage(e), 'error') },
            )
          }
        >
          + 이 장소 즐겨찾기
        </button>
      )}
    </div>
  );
}
