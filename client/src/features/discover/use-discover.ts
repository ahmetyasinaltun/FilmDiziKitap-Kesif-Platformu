import {
  infiniteQueryOptions,
  keepPreviousData,
  useInfiniteQuery,
  useQuery,
} from '@tanstack/react-query';
import { apiFetch } from '../../lib/api';
import type { DiscoverFilters, DiscoverType, Paginated, TitleSummary } from '../../lib/content';
import { apiParams, discoverState, type DiscoverState } from './discover-state';

const STALE = 30 * 60 * 1000;
const DAY = 24 * 60 * 60 * 1000;

export function useTrending() {
  return useQuery({
    queryKey: ['discover', 'trending'],
    queryFn: () => apiFetch<TitleSummary[]>('/discover/trending?type=all&window=week'),
    staleTime: STALE,
  });
}

/** Ana sayfa vitrini: haftanın trendleri, sunucuda ağırlıklı puanla seçilmiş ve sıralı. */
export function useShowcase() {
  return useQuery({
    queryKey: ['discover', 'showcase'],
    queryFn: () => apiFetch<TitleSummary[]>('/discover/showcase'),
    staleTime: STALE,
  });
}

/** "En iyi filmler" ve "En iyi diziler": ağırlıklı TMDB puanıyla sıralı, sunucuda günlük. */
export function useBestTitles(type: DiscoverType) {
  return useQuery({
    queryKey: ['discover', 'best', type],
    queryFn: () => apiFetch<TitleSummary[]>(`/discover/best?type=${type}`),
    staleTime: STALE,
  });
}

/** Keşfet panelindeki tür ve platform adları. Sabit tablo, gün boyu taze sayılır. */
export function useDiscoverFilters() {
  return useQuery({
    queryKey: ['discover', 'filters'],
    queryFn: () => apiFetch<DiscoverFilters>('/discover/filters'),
    staleTime: DAY,
  });
}

function discoverTitlesOptions(state: DiscoverState) {
  const params = apiParams(state);
  return infiniteQueryOptions({
    queryKey: ['discover', 'titles', params.toString()],
    queryFn: ({ pageParam }) => {
      const page = new URLSearchParams(params);
      page.set('page', String(pageParam));
      return apiFetch<Paginated<TitleSummary>>(`/discover/titles?${page}`);
    },
    initialPageParam: 1,
    getNextPageParam: (last) => (last.page < last.totalPages ? last.page + 1 : undefined),
    staleTime: STALE,
  });
}

/**
 * Keşfet listesi, "Daha fazla göster" ile sayfa sayfa. Süzgeç değişirken eski sonuçlar soluk
 * durur, sayfa boşalıp dolmaz. Paneldeki canlı sayaç da aynı anahtarı kullanır: "53 filmi
 * göster"e basınca liste önbellekten anında gelir.
 */
export function useDiscoverTitles(state: DiscoverState, { enabled = true } = {}) {
  return useInfiniteQuery({
    ...discoverTitlesOptions(state),
    placeholderData: keepPreviousData,
    enabled,
  });
}

/**
 * Ana sayfa satırı: Keşfet listesinin ilk sayfası, aynı önbellek anahtarıyla. "Tümünü gör"e
 * basınca Keşfet aynı yapımlarla anında açılır ve satır listenin başıyla birebir aynıdır.
 */
export function useDiscoverRow(...args: Parameters<typeof discoverState>) {
  return useInfiniteQuery({
    ...discoverTitlesOptions(discoverState(...args)),
    select: (data) => data.pages[0]?.results ?? [],
  });
}
