import { useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { pillLink, smallQuietButton } from '../components/button-styles';
import { FilterIcon } from '../components/icons';
import { PosterCard } from '../components/PosterRow';
import { QueryError } from '../components/QueryError';
import { SortSelect } from '../components/SortSelect';
import { ActiveFilters } from '../features/discover/ActiveFilters';
import {
  clearFilters,
  DISCOVER_PATHS,
  filterCount,
  readState,
  sortsFor,
  switchType,
  TYPE_NOUNS,
  writeParams,
  type DiscoverState,
} from '../features/discover/discover-state';
import { FilterFields } from '../features/discover/FilterFields';
import { FilterPanel } from '../features/discover/FilterPanel';
import { useDiscoverFilters, useDiscoverTitles } from '../features/discover/use-discover';
import { uniqueResults } from '../features/search/use-search';
import { pageTitle } from '../lib/brand';
import type { DiscoverType } from '../lib/content';
import { formatInteger } from '../lib/format';

/** Sağ sütun soldaki süzgeçlerle paylaşıldığı için sonuç ızgarasından bir sütun az. */
const grid = 'grid grid-cols-3 gap-x-3 gap-y-6 sm:grid-cols-4 sm:gap-x-4 lg:gap-x-5 xl:grid-cols-5';
const SKELETON_COUNT = 15;

const TYPES: DiscoverType[] = ['movie', 'tv', 'book'];

const PAGE_TITLES: Record<DiscoverType, string> = {
  movie: 'Filmleri keşfet',
  tv: 'Dizileri keşfet',
  book: 'Kitapları keşfet',
};

function statusText(state: DiscoverState, total: number): string {
  const noun = TYPE_NOUNS[state.type].one;
  if (filterCount(state) === 0) {
    if (state.sort === 'popular') {
      // Kitapta popülerlik okuma listesi sayısı, anlık değil: "şu an" denmez.
      return state.type === 'book' ? 'En popüler kitaplar' : `Şu an en popüler ${noun}ler`;
    }
    if (state.sort === 'rating') return `TMDB puanı en yüksek ${noun}ler`;
    if (state.sort === 'editions') return 'En çok baskı yapan kitaplar';
    return `En yeni ${noun}ler`;
  }
  const order = {
    popular: '',
    rating: ', TMDB puanına göre',
    editions: ', baskı sayısına göre',
    new: ', en yeniden eskiye',
  }[state.sort];
  return `${formatInteger(total)} ${noun}${order}`;
}

/** Sıralamanın ya da listenin sınırı: kullanıcı neden bazı yapımları görmediğini bilsin. */
function listNote(state: DiscoverState): string | null {
  if (state.type === 'book') return 'Yalnız Türkçe baskısı olan kitaplar.';
  if (state.sort === 'rating') return 'Yalnız yeterince oy almış yapımlar sıralanır.';
  return null;
}

export function DiscoverPage({ type }: { type: DiscoverType }) {
  const [params, setParams] = useSearchParams();
  const state = readState(type, params);
  const filters = useDiscoverFilters();
  const titles = useDiscoverTitles(state);
  const [panelOpen, setPanelOpen] = useState(false);
  const filterButton = useRef<HTMLButtonElement>(null);

  const update = (next: DiscoverState) =>
    setParams(writeParams(next), { replace: true, preventScrollReset: true });

  const noun = TYPE_NOUNS[type];
  const count = filterCount(state);
  const items = uniqueResults(titles.data?.pages);
  const total = titles.data?.pages[0]?.totalResults ?? 0;

  return (
    <div className="perde-width page-gutter pt-4 sm:pt-8">
      <title>{pageTitle(PAGE_TITLES[type])}</title>

      {/* Üç sekme 320px'te başlığın yanına sığmaz; alt satıra iner, taşmaz. */}
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
        <h1 className="font-display text-[2.5rem] leading-[1.05] sm:text-[3.5rem]">Keşfet</h1>
        <nav aria-label="Film, dizi ya da kitap">
          <ul className="flex gap-1">
            {TYPES.map((item) => (
              <li key={item}>
                <Link
                  to={{
                    pathname: DISCOVER_PATHS[item],
                    search: writeParams(switchType(state, item, filters.data)).toString(),
                  }}
                  replace
                  preventScrollReset
                  aria-current={item === type ? 'page' : undefined}
                  className={pillLink(item === type)}
                >
                  {TYPE_NOUNS[item].label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </div>

      <div className="mt-6 lg:mt-10 lg:grid lg:grid-cols-[16rem_minmax(0,1fr)] lg:gap-12">
        {/* Geniş ekranda süzgeçler hep açık; seçim anında uygulanır. */}
        <aside aria-labelledby="kesfet-suzgecler" className="max-lg:hidden">
          <div className="flex items-baseline justify-between gap-2">
            <h2 id="kesfet-suzgecler" className="font-display text-[1.75rem] leading-tight">
              Süzgeçler
            </h2>
            {count > 0 && (
              <button
                type="button"
                onClick={() => update(clearFilters(state))}
                className="cursor-pointer text-light-dim underline underline-offset-4 hover:text-light"
              >
                Temizle
              </button>
            )}
          </div>
          <div className="mt-5">
            {filters.data ? (
              <FilterFields state={state} filters={filters.data} onChange={update} />
            ) : filters.isError ? (
              <QueryError message={filters.error.message} onRetry={() => void filters.refetch()} />
            ) : (
              <div aria-hidden="true" className="space-y-3">
                {Array.from({ length: 4 }, (_, index) => (
                  <div
                    key={index}
                    className="h-9 animate-pulse rounded-full bg-light/10 motion-reduce:animate-none"
                  />
                ))}
              </div>
            )}
          </div>
        </aside>

        <div className="min-w-0">
          {/* Telefon ve tablette iki düğme: süzgeçler panelde, sıralama anında. */}
          <div className="grid grid-cols-2 gap-2 lg:hidden">
            <button
              ref={filterButton}
              type="button"
              onClick={() => setPanelOpen(true)}
              aria-haspopup="dialog"
              className="pressable flex h-11 cursor-pointer items-center justify-center gap-2 rounded-full text-light shadow-[inset_0_0_0_1px_var(--color-line)] hover:bg-light/10"
            >
              <FilterIcon />
              Filtrele
              {count > 0 && (
                <span className="grid h-6 min-w-6 place-items-center rounded-full bg-light px-1.5 text-sm font-bold text-room">
                  <span className="sr-only">, seçili süzgeç: </span>
                  {count}
                </span>
              )}
            </button>
            <SortSelect
              options={sortsFor(type)}
              value={state.sort}
              onChange={(sort) => update({ ...state, sort })}
            />
          </div>

          {filters.data && count > 0 && (
            <div className="mt-4 lg:hidden">
              <ActiveFilters state={state} filters={filters.data} onChange={update} />
            </div>
          )}

          <div className="mt-6 flex min-h-11 items-center justify-between gap-4 lg:mt-0">
            <div>
              <p role="status" className="text-light-dim">
                {/* Sonuç yoksa aşağıdaki boş durum konuşur; "0 film" ikinci kez söylemez. */}
                {titles.isSuccess && total > 0 ? statusText(state, total) : ' '}
              </p>
              {listNote(state) && <p className="text-sm text-light-dim">{listNote(state)}</p>}
            </div>
            <SortSelect
              options={sortsFor(type)}
              value={state.sort}
              onChange={(sort) => update({ ...state, sort })}
              className="max-lg:hidden"
            />
          </div>

          <div className="mt-4">
            {/* Telefonda soldaki "Süzgeçler" başlığı gizli; kart adları (h3) başlıksız kalmasın. */}
            <h2 className="sr-only">Sonuçlar</h2>
            {titles.isPending ? (
              <div aria-hidden="true" className={grid}>
                {Array.from({ length: SKELETON_COUNT }, (_, index) => (
                  <div
                    key={index}
                    className="aspect-[2/3] animate-pulse bg-room-raised motion-reduce:animate-none"
                  />
                ))}
              </div>
            ) : titles.isError && items.length === 0 ? (
              <QueryError message={titles.error.message} onRetry={() => void titles.refetch()} />
            ) : items.length === 0 && !titles.isPlaceholderData ? (
              <div className="py-8">
                <p className="text-lg">Bu süzgeçlerle {noun.one} bulunamadı.</p>
                <p className="mt-1 text-light-dim">
                  {state.from !== null || state.to !== null
                    ? 'Bir süzgeci kaldırmayı ya da yıl aralığını genişletmeyi dene.'
                    : 'Bir süzgeci kaldırmayı dene.'}
                </p>
                <button
                  type="button"
                  onClick={() => update(clearFilters(state))}
                  className={`${smallQuietButton} mt-5`}
                >
                  Süzgeçleri temizle
                </button>
              </div>
            ) : (
              <div
                aria-busy={titles.isFetching}
                className={`transition-opacity duration-200 ${titles.isPlaceholderData ? 'opacity-60' : ''}`}
              >
                <ul className={grid}>
                  {items.map((item) => (
                    <li key={`${item.type}-${item.id}`}>
                      <PosterCard item={item} />
                    </li>
                  ))}
                </ul>
                {titles.isFetchNextPageError && (
                  <div className="mt-6">
                    <QueryError
                      message={titles.error?.message ?? 'Daha fazla sonuç alınamadı.'}
                      onRetry={() => void titles.fetchNextPage()}
                    />
                  </div>
                )}
                {titles.hasNextPage && !titles.isFetchNextPageError && (
                  <button
                    type="button"
                    disabled={titles.isFetchingNextPage}
                    onClick={() => void titles.fetchNextPage()}
                    className="pressable mx-auto mt-10 flex h-12 cursor-pointer items-center rounded-full bg-light/10 px-6 font-bold text-light shadow-[inset_0_0_0_1px_var(--color-line)] hover:bg-light/15 disabled:cursor-default disabled:opacity-60"
                  >
                    {titles.isFetchingNextPage ? 'Yükleniyor…' : 'Daha fazla göster'}
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {panelOpen && (
        <FilterPanel
          state={state}
          filters={filters.data}
          filtersError={filters.isError ? filters.error.message : null}
          onRetryFilters={() => void filters.refetch()}
          onApply={(next) => {
            update(next);
            setPanelOpen(false);
          }}
          onClose={() => setPanelOpen(false)}
          returnFocus={filterButton}
        />
      )}
    </div>
  );
}
