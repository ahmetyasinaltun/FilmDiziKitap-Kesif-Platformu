import { QueryPosterRow } from '../components/PosterRow';
import { discoverLink } from '../features/discover/discover-state';
import { useBestTitles, useDiscoverRow } from '../features/discover/use-discover';
import { Vitrin } from '../features/discover/Vitrin';
import { BRAND_NAME, pageTitle } from '../lib/brand';

const ROW_SIZE = 6;
/** Sıralama ağırlıklı TMDB puanıyla: az oylu yeni yapım çok oylu klasiklerin önüne geçemez. */
const BEST_NOTE = 'TMDB puanı ve oy sayısına göre';

export function HomePage() {
  const nowPlaying = useDiscoverRow('movie', { inTheaters: true });
  const popularTv = useDiscoverRow('tv');
  const bestMovies = useBestTitles('movie');
  const bestTv = useBestTitles('tv');

  return (
    <>
      <title>{pageTitle()}</title>
      <h1 className="sr-only">
        <span translate="no">{BRAND_NAME}</span>: bugün ne izlesem?
      </h1>
      <Vitrin />
      <div className="perde-width page-gutter mt-16 space-y-14">
        <QueryPosterRow
          title="Vizyonda"
          query={nowPlaying}
          limit={ROW_SIZE}
          layout="screen"
          moreTo={discoverLink('movie', { inTheaters: true })}
        />
        <QueryPosterRow
          title="Popüler diziler"
          query={popularTv}
          limit={ROW_SIZE}
          moreTo={discoverLink('tv')}
        />
        {/* "Tümünü gör" Keşfet'in puan sırasını açar; orada sıralama oy eşiğiyle yapılıyor,
            bu yüzden sıra raftakiyle birebir aynı olmayabilir (kullanıcı kararı, 2026-11-29). */}
        <QueryPosterRow
          title="En iyi filmler"
          query={bestMovies}
          limit={ROW_SIZE}
          note={BEST_NOTE}
          ranked
          moreTo={discoverLink('movie', { sort: 'rating' })}
        />
        <QueryPosterRow
          title="En iyi diziler"
          query={bestTv}
          limit={ROW_SIZE}
          note={BEST_NOTE}
          ranked
          moreTo={discoverLink('tv', { sort: 'rating' })}
        />
      </div>
    </>
  );
}
