import type { DiscoverFilters, DiscoverSort, DiscoverType } from '../../lib/content';

/**
 * Keşfet'in durumu adreste durur; bağlantı paylaşılabilir, detaydan geri dönünce süzgeçler
 * yerinde olur: `/kesfet/dizi?tur=dram&tur=suc&platform=netflix&yerli=1&yil=1990-2020&sira=puan`.
 * Vizyondakiler yalnız filmde: `/kesfet?vizyon=1`. Kitapta yalnız tür ve sıralama var:
 * `/kesfet/kitap?tur=polisiye&sira=baski`.
 * Aynı gruptan birden çok değer tekrar eden parametredir; virgül adreste `%2C` olurdu.
 */
export interface DiscoverState {
  type: DiscoverType;
  genres: string[];
  providers: string[];
  local: boolean;
  /** Yalnız vizyondaki filmler; dizide her zaman false */
  inTheaters: boolean;
  from: number | null;
  to: number | null;
  sort: DiscoverSort;
}

export const DISCOVER_PATHS: Record<DiscoverType, string> = {
  movie: '/kesfet',
  tv: '/kesfet/dizi',
  book: '/kesfet/kitap',
};

/** Sabit isimler; Türkçe ekleri elle yazılabiliyor ("filmi", "diziyi", "kitabı"). */
export const TYPE_NOUNS = {
  movie: { one: 'film', accusative: 'filmi', label: 'Film' },
  tv: { one: 'dizi', accusative: 'diziyi', label: 'Dizi' },
  book: { one: 'kitap', accusative: 'kitabı', label: 'Kitap' },
} as const;

export interface SortOption {
  value: DiscoverSort;
  /** Adresteki değer (`?sira=puan`); varsayılan sıralama adrese yazılmaz */
  param: string | null;
  label: string;
}

const TITLE_SORTS: SortOption[] = [
  { value: 'popular', param: null, label: 'Popüler' },
  { value: 'rating', param: 'puan', label: 'TMDB puanı' },
  { value: 'new', param: 'yeni', label: 'En yeni' },
];

/** Kitapta okur puanı yok (Open Library'de 2-6 oy); popüler, okuma listesi sayısıdır. */
const BOOK_SORTS: SortOption[] = [
  { value: 'popular', param: null, label: 'Popüler' },
  { value: 'editions', param: 'baski', label: 'En çok baskı' },
  { value: 'new', param: 'yeni', label: 'En yeni' },
];

export function sortsFor(type: DiscoverType): SortOption[] {
  return type === 'book' ? BOOK_SORTS : TITLE_SORTS;
}

/** O sekmede olmayan sıralama varsayılana döner (filmden kitaba geçerken "TMDB puanı" gibi). */
function sortIn(type: DiscoverType, sort: DiscoverSort): DiscoverSort {
  return sortsFor(type).some((option) => option.value === sort) ? sort : 'popular';
}

export const MIN_YEAR = 1900;

const unique = (values: string[]) => [...new Set(values.filter(Boolean))];

function yearOf(text: string | undefined): number | null {
  if (!text) return null;
  const year = Number(text);
  return Number.isInteger(year) && year >= MIN_YEAR && year <= 2100 ? year : null;
}

export function readState(type: DiscoverType, params: URLSearchParams): DiscoverState {
  const [from, to] = (params.get('yil') ?? '').split('-');
  const sort =
    sortsFor(type).find((option) => option.param !== null && option.param === params.get('sira'))
      ?.value ?? 'popular';
  const state: DiscoverState = {
    type,
    genres: unique(params.getAll('tur')),
    providers: unique(params.getAll('platform')),
    local: params.get('yerli') === '1',
    // Elle yazılmış `/kesfet/dizi?vizyon=1` sunucudan 400 almasın: dizide yok sayılır.
    inTheaters: type === 'movie' && params.get('vizyon') === '1',
    from: yearOf(from),
    to: yearOf(to),
    sort,
  };
  // Kitapta yalnız tür ve sıralama var; elle yazılmış film süzgeçleri yok sayılır.
  return type === 'book' ? withoutTitleFilters(state) : state;
}

function withoutTitleFilters(state: DiscoverState): DiscoverState {
  return { ...state, providers: [], local: false, inTheaters: false, from: null, to: null };
}

export function writeParams(state: DiscoverState): URLSearchParams {
  const params = new URLSearchParams();
  for (const genre of state.genres) params.append('tur', genre);
  for (const provider of state.providers) params.append('platform', provider);
  if (state.local) params.set('yerli', '1');
  if (state.inTheaters) params.set('vizyon', '1');
  if (state.from !== null || state.to !== null) {
    params.set('yil', `${state.from ?? ''}-${state.to ?? ''}`);
  }
  const sort = sortsFor(state.type).find((item) => item.value === state.sort)?.param;
  if (sort) params.set('sira', sort);
  return params;
}

/** Sunucunun beklediği sorgu (`/api/discover/titles`), sayfa hariç. */
export function apiParams(state: DiscoverState): URLSearchParams {
  const params = new URLSearchParams({ type: state.type, sort: state.sort });
  if (state.genres.length > 0) params.set('genres', state.genres.join(','));
  if (state.providers.length > 0) params.set('providers', state.providers.join(','));
  if (state.local) params.set('local', 'true');
  if (state.inTheaters) params.set('inTheaters', 'true');
  if (state.from !== null) params.set('from', String(state.from));
  if (state.to !== null) params.set('to', String(state.to));
  return params;
}

/** "Filtrele" düğmesindeki sayı: yıl aralığı tek süzgeç sayılır. */
export function filterCount(state: DiscoverState): number {
  const years = state.from !== null || state.to !== null ? 1 : 0;
  const switches = (state.local ? 1 : 0) + (state.inTheaters ? 1 : 0);
  return state.genres.length + state.providers.length + switches + years;
}

const NO_FILTERS = {
  genres: [],
  providers: [],
  local: false,
  inTheaters: false,
  from: null,
  to: null,
} satisfies Omit<DiscoverState, 'type' | 'sort'>;

export function clearFilters(state: DiscoverState): DiscoverState {
  return { ...state, ...NO_FILTERS };
}

type StatePatch = Partial<Omit<DiscoverState, 'type'>>;

/** Adresten değil koddan kurulan durum: ana sayfa satırları Keşfet listesinin ilk sayfasıdır. */
export function discoverState(type: DiscoverType, patch: StatePatch = {}): DiscoverState {
  return { ...NO_FILTERS, sort: 'popular', ...patch, type };
}

/**
 * Başka sayfalardan Keşfet'e bağlantı: ana sayfa satırlarının "Tümünü gör"ü, detaydaki türler.
 * `discoverLink('movie', { genres: ['gerilim'] })` → `/kesfet?tur=gerilim`
 */
export function discoverLink(type: DiscoverType, patch: StatePatch = {}): string {
  const search = writeParams(discoverState(type, patch)).toString();
  return search ? `${DISCOVER_PATHS[type]}?${search}` : DISCOVER_PATHS[type];
}

/**
 * Film ile dizi arasında geçerken süzgeçler korunur; yalnız öbür türde olmayan türler düşer
 * ("Gerilim" dizide yok). Tür listesi henüz gelmediyse hangisinin geçerli olduğu bilinmez,
 * türlerin hepsi düşer; sunucu geçersiz türü 400 ile reddederdi.
 */
export function switchType(
  state: DiscoverState,
  type: DiscoverType,
  filters: DiscoverFilters | undefined,
): DiscoverState {
  const available = new Set(filters?.genres[type].map((genre) => genre.slug) ?? []);
  const next: DiscoverState = {
    ...state,
    type,
    // Ortak türler korunur: Film'de "Korku" seçiliyken Kitap'a geçen korku kitaplarını görür.
    genres: state.genres.filter((slug) => available.has(slug)),
    // Dizide vizyon yok; filme dönünce de kendiliğinden geri gelmez.
    inTheaters: type === 'movie' && state.inTheaters,
    sort: sortIn(type, state.sort),
  };
  return type === 'book' ? withoutTitleFilters(next) : next;
}

export function toggle(values: string[], value: string, on: boolean): string[] {
  return on ? unique([...values, value]) : values.filter((item) => item !== value);
}

/** Tek bir süzgeç: paneldeki "son seçim" önerisi bunu adıyla gösterip kaldırır. */
export type FilterRef =
  | { kind: 'genre' | 'provider'; slug: string }
  | { kind: 'local' }
  | { kind: 'theaters' }
  | { kind: 'years' };

/** İki durum arasında yeni eklenen süzgeç; kaldırma ya da değişiklik yoksa null. */
export function addedFilter(prev: DiscoverState, next: DiscoverState): FilterRef | null {
  const genre = next.genres.find((slug) => !prev.genres.includes(slug));
  if (genre) return { kind: 'genre', slug: genre };
  const provider = next.providers.find((slug) => !prev.providers.includes(slug));
  if (provider) return { kind: 'provider', slug: provider };
  if (next.local && !prev.local) return { kind: 'local' };
  if (next.inTheaters && !prev.inTheaters) return { kind: 'theaters' };
  const yearsChanged = next.from !== prev.from || next.to !== prev.to;
  if (yearsChanged && (next.from !== null || next.to !== null)) return { kind: 'years' };
  return null;
}

export function hasFilter(state: DiscoverState, ref: FilterRef): boolean {
  switch (ref.kind) {
    case 'genre':
      return state.genres.includes(ref.slug);
    case 'provider':
      return state.providers.includes(ref.slug);
    case 'local':
      return state.local;
    case 'theaters':
      return state.inTheaters;
    case 'years':
      return state.from !== null || state.to !== null;
  }
}

export function removeFilter(state: DiscoverState, ref: FilterRef): DiscoverState {
  switch (ref.kind) {
    case 'genre':
      return { ...state, genres: state.genres.filter((slug) => slug !== ref.slug) };
    case 'provider':
      return { ...state, providers: state.providers.filter((slug) => slug !== ref.slug) };
    case 'local':
      return { ...state, local: false };
    case 'theaters':
      return { ...state, inTheaters: false };
    case 'years':
      return { ...state, from: null, to: null };
  }
}

/** Süzgecin ekrandaki adı: "Gerilim", "Netflix", "Yerli yapım", "Vizyonda", "1990–2020". */
export function filterLabel(
  state: DiscoverState,
  ref: FilterRef,
  filters: DiscoverFilters,
): string {
  switch (ref.kind) {
    case 'genre':
      return filters.genres[state.type].find((genre) => genre.slug === ref.slug)?.name ?? ref.slug;
    case 'provider':
      return filters.providers.find((provider) => provider.slug === ref.slug)?.name ?? ref.slug;
    case 'local':
      return 'Yerli yapım';
    case 'theaters':
      return 'Vizyonda';
    case 'years':
      return yearLabel(state.from, state.to) ?? '';
  }
}

/** "1990–2020", "1990 ve sonrası", "2020 ve öncesi" */
export function yearLabel(from: number | null, to: number | null): string | null {
  if (from !== null && to !== null) return from === to ? String(from) : `${from}–${to}`;
  if (from !== null) return `${from} ve sonrası`;
  if (to !== null) return `${to} ve öncesi`;
  return null;
}
