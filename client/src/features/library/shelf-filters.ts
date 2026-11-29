import { useSearchParams } from 'react-router';
import type { LibrarySort, LibraryStatus, MediaType } from '../../lib/content';
import { useLibraryList } from './use-library';

export const TYPE_FILTERS: { param: string | null; label: string; value?: MediaType }[] = [
  { param: null, label: 'Tümü' },
  { param: 'film', label: 'Film', value: 'movie' },
  { param: 'dizi', label: 'Dizi', value: 'tv' },
  { param: 'kitap', label: 'Kitap', value: 'book' },
];

export const STATUS_FILTERS: { param: string | null; label: string; value?: LibraryStatus }[] = [
  { param: null, label: 'Hepsi' },
  { param: 'sirada', label: 'Sırada', value: 'planned' },
  { param: 'bitti', label: 'Bitti', value: 'completed' },
];

/** Varsayılan (son eklenen) adrese yazılmaz; Keşfet'teki gibi `?sira=puan`. */
export const SORT_OPTIONS: { param: string | null; label: string; value: LibrarySort }[] = [
  { param: null, label: 'Son eklenen', value: 'added' },
  { param: 'puan', label: 'En yüksek puan', value: 'rating' },
  { param: 'ad', label: 'Ada göre', value: 'title' },
];

export const SORT_PARAM = 'sira';

/**
 * Adresteki süzgeç ve sırayla (`?tur=film&durum=bitti&sira=puan`) bir kullanıcının kütüphanesi.
 * Raf ve profil sayfası aynı sorguyu okur; sorgu anahtarı aynı olduğu için tek istek gider.
 */
export function useShelfList(username: string) {
  const [params] = useSearchParams();
  const type = TYPE_FILTERS.find((filter) => filter.param === params.get('tur'))?.value;
  const status = STATUS_FILTERS.find((filter) => filter.param === params.get('durum'))?.value;
  const sort =
    SORT_OPTIONS.find((option) => option.param === params.get(SORT_PARAM))?.value ?? 'added';
  return {
    list: useLibraryList(username, { type, status, sort }),
    // Sıra süzmez: boş durum metni yalnız tür ve duruma bakar.
    filtered: type !== undefined || status !== undefined,
    sort,
  };
}
