import { keepPreviousData, useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { apiFetch } from '../../lib/api';
import type { DiscoverFilters, Paginated, TitleSummary } from '../../lib/content';
import { apiParams, type DiscoverState } from './discover-state';

const STALE = 30 * 60 * 1000;
const DAY = 24 * 60 * 60 * 1000;

export function useTrending() {
  return useQuery({
    queryKey: ['discover', 'trending'],
    queryFn: () => apiFetch<TitleSummary[]>('/discover/trending?type=all&window=week'),
    staleTime: STALE,
  });
}

function usePaginatedList(name: string) {
  return useQuery({
    queryKey: ['discover', name],
    queryFn: () => apiFetch<Paginated<TitleSummary>>(`/discover/${name}`),
    select: (page) => page.results,
    staleTime: STALE,
  });
}

export const useNowPlaying = () => usePaginatedList('now-playing');
export const usePopularTv = () => usePaginatedList('popular-tv');

/** Keşfet panelindeki tür ve platform adları. Sabit tablo, gün boyu taze sayılır. */
export function useDiscoverFilters() {
  return useQuery({
    queryKey: ['discover', 'filters'],
    queryFn: () => apiFetch<DiscoverFilters>('/discover/filters'),
    staleTime: DAY,
  });
}

/**
 * Keşfet listesi, "Daha fazla göster" ile sayfa sayfa. Süzgeç değişirken eski sonuçlar soluk
 * durur, sayfa boşalıp dolmaz. Paneldeki canlı sayaç da aynı anahtarı kullanır: "53 filmi
 * göster"e basınca liste önbellekten anında gelir.
 */
export function useDiscoverTitles(state: DiscoverState, { enabled = true } = {}) {
  const params = apiParams(state);
  return useInfiniteQuery({
    queryKey: ['discover', 'titles', params.toString()],
    queryFn: ({ pageParam }) => {
      const page = new URLSearchParams(params);
      page.set('page', String(pageParam));
      return apiFetch<Paginated<TitleSummary>>(`/discover/titles?${page}`);
    },
    initialPageParam: 1,
    getNextPageParam: (last) => (last.page < last.totalPages ? last.page + 1 : undefined),
    staleTime: STALE,
    placeholderData: keepPreviousData,
    enabled,
  });
}
