import { useState } from 'react';
import { QueryError } from '../../components/QueryError';
import { Stage, StageSkeleton } from '../titles/Stage';
import { useTitle } from '../titles/use-title';
import { FilmQueue, QueueSkeleton } from './FilmQueue';
import { useShowcase } from './use-discover';

/** Ana sayfanın ilk ekranı: haftanın öne çıkanları perdede, seçim alttaki sırayla değişir. */
export function Vitrin() {
  const showcase = useShowcase();
  const [selectedId, setSelectedId] = useState<string>();

  // Sıra sunucuda: haftanın trendleri ağırlıklı puanla, oysuz yapımlar hariç. Vitrin "ne
  // izlesem?" sorusuna iyi bir cevapla açılsın; 11 oylu bir yapım başa geçemesin.
  const items = showcase.data ?? [];
  const selected = items.find((item) => item.id === selectedId) ?? items[0];
  const detail = useTitle(selected?.type, selected?.id);

  if (showcase.isPending) {
    return (
      <StageSkeleton>
        <QueueSkeleton />
      </StageSkeleton>
    );
  }

  if (showcase.isError) {
    return (
      <div className="perde-width page-gutter py-16">
        <QueryError message={showcase.error.message} onRetry={() => void showcase.refetch()} />
      </div>
    );
  }

  if (!selected) {
    return (
      <p className="perde-width page-gutter py-16 text-light-dim">
        Bu hafta gösterilecek bir yapım bulunamadı.
      </p>
    );
  }

  return (
    <Stage summary={selected} detail={detail.data} detailStatus={detail.status} linkToDetail>
      <FilmQueue
        items={items}
        label="Bu hafta öne çıkanlar"
        selectedId={selected.id}
        onSelect={setSelectedId}
      />
    </Stage>
  );
}
